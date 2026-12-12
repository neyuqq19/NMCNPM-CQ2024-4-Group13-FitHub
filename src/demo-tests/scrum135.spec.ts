import { test,expect,type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdirSync,writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { applyDemoFixtures,planDemoFixtures } from "../backend/prisma/demo-fixtures";

async function login(page:Page,url:string,email:string){
  await page.clock.setFixedTime(new Date(process.env.DEMO_UI_CLOCK!));
  await page.goto(url);
  await page.getByLabel("Email hoặc số điện thoại",{exact:true}).fill(email);
  await page.getByLabel("Mật khẩu",{exact:true}).fill(process.env.SEED_PASSWORD!);
  const response=page.waitForResponse(r=>r.url().endsWith("/api/auth/login")&&r.request().method()==="POST");
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  expect((await response).status()).toBe(200);
}

test("SCRUM135 full UI: Web PT issues code, Mobile confirms, Admin resolves incident and verifies report",async({browser})=>{
  const db=new PrismaClient();
  const runId="ui135-"+randomUUID().slice(0,12);
  const clock=new Date(process.env.DEMO_UI_CLOCK!);
  const demoAt=new Date(+clock+5*60000+7*3600000).toISOString().slice(0,19)+"+07:00";
  const options={runId,demoAt},plan=planDemoFixtures(options);
  const contexts=await Promise.all([browser.newContext(),browser.newContext(),browser.newContext({viewport:{width:390,height:844}})]);
  const [admin,trainer,member]=await Promise.all(contexts.map(c=>c.newPage()));
  const dir=resolve(process.env.DEMO_UI_EVIDENCE_DIR||".local/demo-ui-evidence",runId);
  mkdirSync(dir,{recursive:true});
  try{
    const fixture=await applyDemoFixtures(db,options,process.env,clock);
    expect(fixture.readyNow).toBe(true);
    await login(admin,"http://127.0.0.1:5175/#/login",plan.accounts.admin);
    await expect(admin.getByRole("link",{name:"Báo cáo vận hành"}).first()).toBeVisible();
    await login(trainer,"http://127.0.0.1:5175/#/login",plan.accounts.trainer);
    await trainer.getByRole("link",{name:"Lịch hẹn PT"}).first().click();
    const row=trainer.getByRole("row").filter({hasText:fixture.codes.appointment});
    await expect(row).toBeVisible();
    await login(member,"http://127.0.0.1:8083/",plan.accounts.member);
    await member.getByRole("button",{name:"Tìm huấn luyện viên",exact:true}).click();
    await member.getByRole("button",{name:"Xem tất cả",exact:true}).click();
    await member.getByRole("button",{name:`Quét mã xác nhận lịch ${fixture.codes.appointment}`,exact:true}).click();
    const started=Date.now();
    await row.getByRole("button",{name:"Tạo QR xác nhận",exact:true}).click();
    const dialog=trainer.getByRole("dialog");
    await expect(dialog.locator(".pt-manual-code-value")).toHaveText(/^[A-Z2-9]{5}$/);
    // Read only the visible one-time code; never record it or browser session state.
    const code=(await dialog.locator(".pt-manual-code-value").innerText()).trim();
    await member.getByLabel("Mã QR do PT cung cấp").fill(code);
    await member.getByRole("button",{name:"Kiểm tra lịch",exact:true}).click();
    await member.getByRole("button",{name:"Xác nhận hoàn tất",exact:true}).click();
    await expect(member.getByText("Đã hoàn thành · COMPLETED")).toBeVisible();
    await member.getByText("Đã hoàn thành · COMPLETED").scrollIntoViewIfNeeded();
    await member.screenshot({path:resolve(dir,"member-completed.png")});
    await dialog.getByRole("button",{name:"Đóng",exact:true}).click();
    await trainer.reload();
    await expect(trainer.getByRole("row").filter({hasText:fixture.codes.appointment})).toContainText("Đã hoàn thành");
    await trainer.screenshot({path:resolve(dir,"trainer-completed.png")});
    await admin.goto(`http://127.0.0.1:5175/#/equipments/${plan.ids.equipmentBroken}`);
    await admin.getByRole("button",{name:"Nghiệm thu bảo trì",exact:true}).click();
    await admin.getByLabel("Biên bản nghiệm thu / Kết quả xử lý *",{exact:true}).fill("Đã kiểm tra và nghiệm thu thiết bị demo SCRUM135.");
    await admin.getByRole("button",{name:"Hoàn tất nghiệm thu",exact:true}).click();
    await expect(admin.getByText("Đã nghiệm thu",{exact:true}).first()).toBeVisible();
    await admin.getByText("Đã nghiệm thu",{exact:true}).first().scrollIntoViewIfNeeded();
    await admin.screenshot({path:resolve(dir,"admin-resolved.png")});
    await admin.goto("http://127.0.0.1:5175/#/reports/operations");
    await admin.getByLabel("Từ ngày",{exact:true}).fill(fixture.reportPeriod.from);
    await admin.getByLabel("Đến ngày",{exact:true}).fill(fixture.reportPeriod.to);
    const reportResponse=admin.waitForResponse(r=>r.url().includes("/api/reports/operations?")&&r.url().includes("from="+fixture.reportPeriod.from));
    await admin.getByRole("button",{name:"Áp dụng",exact:true}).click();
    expect((await reportResponse).status()).toBe(200);
    await expect(admin.getByRole("heading",{name:"Báo cáo vận hành",exact:true})).toBeVisible();
    await admin.screenshot({path:resolve(dir,"operations-report.png")});
    const appointment=await db.appointment.findUniqueOrThrow({where:{id:plan.ids.appointment}});
    const incident=await db.equipmentIncident.findUniqueOrThrow({where:{id:plan.ids.incident}});
    const equipment=await db.equipment.findUniqueOrThrow({where:{id:plan.ids.equipmentBroken}});
    const commission=await db.commissionAccrual.findMany({where:{appointmentId:plan.ids.appointment}});
    expect(appointment.status).toBe("COMPLETED");expect(incident.status).toBe("RESOLVED");expect(equipment.status).toBe("OPERATIONAL");
    expect(commission).toHaveLength(1);expect(commission[0].amountVnd).toBe(50000);
    writeFileSync(resolve(dir,"result.json"),JSON.stringify({recordedAt:new Date().toISOString(),runId,environment:"isolated Local fithub_test",testClock:process.env.DEMO_UI_CLOCK,platforms:["Web Admin","Web PT","Mobile client on Web"],pass:true,appointment:appointment.status,incident:incident.status,equipment:equipment.status,commissionVnd:commission[0].amountVnd,uiStepsElapsedMs:Date.now()-started,physicalPhone:false,humanJointRehearsal:false},null,2)+"\n");
  }finally{
    await Promise.all(contexts.map(c=>c.close()));
    await db.user.updateMany({where:{id:{in:[plan.ids.admin,plan.ids.member,plan.ids.trainer]}},data:{status:"DEACTIVATED"}});
    await db.$disconnect();
  }
});
