import "reflect-metadata";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/http-exception.filter";
import { CompletionService } from "../src/modules/pa5/completion.service";
import { CheckInsService } from "../src/modules/check-ins/check-ins.service";
import { PtBookingsService } from "../src/modules/pt-bookings/pt-bookings.service";
import { WorkingSlotsService } from "../src/modules/trainers/working-slots.service";
import { applyDemoFixtures, inspectDemoFixtures, planDemoFixtures } from "../prisma/demo-fixtures";

for (const value of [process.env.DATABASE_URL,process.env.DIRECT_URL]) {
  const u = new URL(value || "postgresql://invalid/invalid");
  if (!["localhost","127.0.0.1"].includes(u.hostname) || u.pathname !== "/fithub_test") throw Error("135 tests require local fithub_test");
}
process.env.AI_PROVIDER_MODE = "FAKE";
process.env.INCIDENT_OUTBOX_ENABLED = "false";
process.env.REMINDER_DISPATCH_ENABLED = "false";
process.env.PT_COMMISSION_PER_SESSION_VND = "50000";
process.env.PT_COMPLETION_SECRET = "fixture-135-completion-secret-for-tests-only";
const env = { ...process.env, NODE_ENV: "test", SEED_PASSWORD: "Fixture135!Private2026" };
const db = new PrismaClient();
const actorIds = new Set<string>();
const options = () => {
  const value = { runId: `t135-${randomUUID().slice(0,12)}`, demoAt: "2030-03-01T12:00:00+07:00" };
  const p = planDemoFixtures(value);
  for (const id of [p.ids.admin,p.ids.member,p.ids.trainer]) actorIds.add(id);
  return value;
};
const clock = new Date("2030-03-01T04:55:00Z");
let app: Awaited<ReturnType<typeof NestFactory.create>>, base: string;
before(async () => {
  await db.$connect();
  app = await NestFactory.create(AppModule, { logger: false });
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0,"127.0.0.1"); base = await app.getUrl();
  // Explicit test clock only; deployed services are never modified.
  for (const service of [CompletionService,CheckInsService,PtBookingsService,WorkingSlotsService] as const)
    (app.get(service) as { now: () => Date }).now = () => new Date(+clock);
});
after(async () => {
  await app?.close();
  // Retain immutable financial history but do not accumulate active recipients
  // for later outbox tests each time this suite is rerun.
  await db.user.updateMany({where:{id:{in:[...actorIds]}},data:{status:"DEACTIVATED"}});
  await db.$disconnect();
});
async function call(path: string, token?: string, body?: unknown) {
  const r = await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return { status:r.status, body:await r.json() };
}
async function login(email: string, role: string) {
  const r = await call("/api/auth/login",undefined,{identifier:email,password:env.SEED_PASSWORD,platform:role==="MEMBER"?"MOBILE":"WEB",deviceId:randomUUID(),requestId:randomUUID()});
  assert.equal(r.status,200);
  const user = await db.user.findUniqueOrThrow({where:{email}});
  await db.session.updateMany({where:{userId:user.id,revokedAt:null},data:{expiresAt:new Date("2099-01-01")}});
  return r.body.accessToken as string;
}

test("135 apply: concurrent same run creates once, read-only check and rerun preserve counts, identities and password", async () => {
  const o=options();
  const missing=await inspectDemoFixtures(db,o,env,clock);assert.equal(missing.readyNow,false);assert.equal(missing.state.appointment,null);
  const first=await Promise.all([applyDemoFixtures(db,o,env,clock),applyDemoFixtures(db,o,env,clock)]);
  assert.deepEqual(first.map(x=>x.created).sort(),[false,true]);
  assert.ok(first.every(x=>x.readyNow));
  const p=planDemoFixtures(o);
  const password=await db.user.findUniqueOrThrow({where:{id:p.ids.member}});
  const counts=async()=>Promise.all([db.payment.count(),db.workingSlot.count(),db.auditLog.count(),db.appointment.count(),db.checkInRecord.count()]);
  const before=await counts();
  assert.ok((await inspectDemoFixtures(db,o,env,clock)).readyNow);
  await applyDemoFixtures(db,o,{...env,SEED_PASSWORD:"Different135!Password"},clock);
  assert.deepEqual(await counts(),before);
  assert.equal((await db.user.findUniqueOrThrow({where:{id:p.ids.member}})).passwordHash,password.passwordHash);
  await assert.rejects(applyDemoFixtures(db,{...o,demoAt:"2030-03-01T12:01:00+07:00"},env,clock),/CONFIG_CONFLICT/);
  assert.deepEqual(await counts(),before);
});

test("135 apply: email collisions roll back all writes; missing/late/far-future plans and remote env rejected", async () => {
  const o=options(), p=planDemoFixtures(o);
  const existing=await db.user.create({data:{email:p.accounts.member,displayName:"Unrelated",role:"MEMBER"}});
  await assert.rejects(applyDemoFixtures(db,o,env,clock));
  assert.equal(await db.user.count({where:{id:p.ids.admin}}),0);
  assert.equal(await db.auditLog.count({where:{id:p.ids.run}}),0);
  assert.equal((await db.user.findUniqueOrThrow({where:{id:existing.id}})).displayName,"Unrelated");
  const before=await db.user.count();
  await assert.rejects(applyDemoFixtures(db,options(),{...env,SEED_PASSWORD:""},clock),/PASSWORD_REQUIRED/);
  await assert.rejects(applyDemoFixtures(db,options(),env,new Date("2030-03-02")),/NEXT_21_DAYS/);
  await assert.rejects(applyDemoFixtures(db,options(),env,new Date("2030-01-01")),/NEXT_21_DAYS/);
  await assert.rejects(applyDemoFixtures(db,options(),{...env,DIRECT_URL:"postgresql://private@remote/fithub"},clock),/LOCAL_DATABASE/);
  const wrong = new URL(env.DATABASE_URL!); wrong.pathname="/fithub";
  await assert.rejects(applyDemoFixtures(db,options(),{...env,DATABASE_URL:wrong.href,DIRECT_URL:wrong.href},clock),/CONNECTED_DATABASE_MISMATCH/);
  assert.equal(await db.user.count(),before);
});

test("135 rehearsal: two independent runs complete QR, booking, UC09/commission, incident and report via HTTP", async () => {
  for (let iteration=0;iteration<2;iteration++) {
    const o=options(), p=planDemoFixtures(o);
    const run=await applyDemoFixtures(db,o,env,clock);
    assert.ok(run.readyNow);
    const admin=await login(p.accounts.admin,"ADMIN"), trainer=await login(p.accounts.trainer,"TRAINER"), member=await login(p.accounts.member,"MEMBER");
    const normalEquipment=await call("/api/equipments",admin,{name:"Máy tạo qua API sau seed",category:"FUNCTIONAL",zone:"Regression SCRUM135"});
    assert.equal(normalEquipment.status,201);assert.match(normalEquipment.body.code,/^EQ-FUNCTIONAL-\d+$/);
    assert.equal((await call("/api/check-ins/qr",member,{})).status,200);
    const slots=await call(`/api/trainers/${run.profiles.trainerId}/available-slots?date=2030-03-01`,member);
    assert.equal(slots.status,200);assert.ok(slots.body.some((s:any)=>s.id===p.ids.openSlot));
    const booking=await call("/api/appointments",member,{slotId:p.ids.openSlot});assert.equal(booking.status,201);
    assert.equal((await call("/api/appointments",member,{slotId:p.ids.openSlot})).status,409);
    const path=`/api/appointments/${p.ids.appointment}`;
    assert.equal((await call(path+"/completion-qr",member,{})).status,403);
    const issue=await call(path+"/completion-qr",trainer,{});assert.equal(issue.status,201);
    const body={requestId:randomUUID(),qrPayload:issue.body.manualCode};
    const complete=await call(path+"/confirm-completion",member,body);
    assert.equal(complete.status,200);assert.equal(complete.body.appointment.status,"COMPLETED");assert.equal(complete.body.commission.amountVnd,50000);
    assert.deepEqual((await call(path+"/confirm-completion",member,body)).body,complete.body);
    assert.equal(await db.commissionAccrual.count({where:{appointmentId:p.ids.appointment}}),1);
    const incident=await call("/api/incidents",member,{requestId:randomUUID(),equipmentId:p.ids.equipmentReady,incidentType:"NOISE",description:"Máy demo phát tiếng ồn bất thường."});assert.equal(incident.status,201);
    const resolve=await call(`/api/equipments/${p.ids.equipmentBroken}/resolve-maintenance`,admin,{resolutionNote:"Đã sửa và thử máy trong diễn tập",nextStatus:"OPERATIONAL"});assert.equal(resolve.status,200);
    assert.equal((await db.equipmentIncident.findUniqueOrThrow({where:{id:p.ids.incident}})).status,"RESOLVED");
    const report=await call(`/api/reports/operations?from=${p.reportPeriod.from}&to=${p.reportPeriod.to}`,admin);assert.equal(report.status,200);
    const sum=await db.payment.aggregate({where:{status:"CONFIRMED",code:{not:{startsWith:"GD-TESTQR-"}},confirmedAt:{gte:new Date(p.reportPeriod.from+"T00:00:00+07:00"),lt:new Date("2030-03-02T00:00:00+07:00")}},_sum:{amount:true}});
    assert.equal(report.body.metrics.collectedVnd.value,sum._sum.amount?.toString()??"0");
    assert.ok(report.body.metrics.checkIns.value>=1);
    for(const metric of ["refundedVnd","netCollectedVnd","ptUtilization","churn","retention"])assert.equal(report.body.metrics[metric].dataStatus,"INSUFFICIENT_HISTORY");
    const reapplied=await applyDemoFixtures(db,o,env,clock);assert.equal(reapplied.created,false);assert.equal(reapplied.state.appointment,"COMPLETED");assert.equal(reapplied.state.incident,"RESOLVED");assert.equal(reapplied.state.ptRemaining,2);assert.equal(reapplied.readyNow,false);
  }
});
