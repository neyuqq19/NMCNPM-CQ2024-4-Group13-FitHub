import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { loadDemoEnv,root } from "./demo-config.mjs";
try {
  const url = new URL(process.env.TEST_DATABASE_URL || loadDemoEnv().DATABASE_URL);
  if (!["localhost","127.0.0.1"].includes(url.hostname)) throw Error();
  if (!process.env.TEST_DATABASE_URL) url.pathname = "/fithub_test";
  if (url.pathname !== "/fithub_test") throw Error();
  const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const env={...process.env,DATABASE_URL:url.href,DIRECT_URL:url.href,NODE_ENV:"test",SEED_PASSWORD:"DemoUiFixture!2026",DEMO_UI_CLOCK:day+"T12:00:00+07:00",AI_PROVIDER_MODE:"FAKE",FIREBASE_SERVICE_ACCOUNT_JSON:"",FIREBASE_SERVICE_ACCOUNT_PATH:"",GOOGLE_APPLICATION_CREDENTIALS:"",INCIDENT_OUTBOX_ENABLED:"false",REMINDER_DISPATCH_ENABLED:"false",PT_COMMISSION_PER_SESSION_VND:"50000"};
  for(const [args,cwd] of [
    [[resolve(root,"node_modules/prisma/build/index.js"),"migrate","deploy"],resolve(root,"backend")],
    [[resolve(root,"node_modules/@playwright/test/cli.js"),"test","--config","playwright.demo.config.ts",...process.argv.slice(2)],root],
  ]) {const r=spawnSync(process.execPath,args,{cwd,env,stdio:"inherit",windowsHide:true});if(r.status!==0){process.exitCode=r.status??1;break;}}
} catch {console.error("DEMO_UI_REQUIRES_LOCAL_TEST_DATABASE");process.exitCode=1;}
