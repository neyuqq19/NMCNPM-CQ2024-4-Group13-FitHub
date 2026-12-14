import {test,expect,type Page} from '@playwright/test';
import {PrismaClient} from '@prisma/client';
import {randomInt,randomUUID} from 'node:crypto';
import {checkInFixture} from '../../backend/test/check-in-fixture';
const api='http://127.0.0.1:3102/api';
async function signIn(page:Page,f:{email:string,password:string}){
  await page.goto('/');
  await page.getByLabel('Email hoặc số điện thoại',{exact:true}).fill(f.email);
  await page.getByLabel('Mật khẩu',{exact:true}).fill(f.password);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await expect(page.getByText('GÓI TẬP HIỆN TẠI',{exact:true})).toBeVisible();
}
test('Profile refreshes after Admin purchases a package and updates contact without Member logging in again',async({page})=>{
  const f=await checkInFixture(false),db=new PrismaClient();
  try{
    await signIn(page,f);
    await page.getByRole('button',{name:'Cá nhân',exact:true}).click();
    await expect(page.getByText('CHƯA ĐĂNG KÝ',{exact:true})).toBeVisible();
    const auth=await page.request.post(api+'/auth/login',{data:{identifier:'admin@fithub.vn',password:process.env.SEED_PASSWORD!,platform:'WEB',deviceId:randomUUID(),requestId:randomUUID()}});
    expect(auth.status()).toBe(200);
    const headers={Authorization:'Bearer '+(await auth.json()).accessToken};
    const phone='09'+randomInt(10000000,100000000);
    const profile=await page.request.patch(api+'/members/'+f.memberId,{headers,data:{displayName:'Hồ sơ sau cập nhật',phone,dateOfBirth:'1998-05-20',gender:'MALE',address:'TP.HCM',version:0}});
    expect(profile.status()).toBe(200);
    const pack=await db.package.create({data:{code:'PROFILE-'+randomUUID(),name:'Gói hồ sơ '+randomUUID().slice(0,6),price:150000,durationMonths:3,grantsGymAccess:true,ptSessionsIncluded:4}});
    const startsOn=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const order=await page.request.post(api+'/members/'+f.memberId+'/memberships',{headers,data:{requestId:randomUUID(),packageId:pack.id,startsOn,expectedPrice:150000}});
    expect(order.status()).toBe(201);
    await page.getByRole('button',{name:'Tải lại hồ sơ',exact:true}).click();
    await expect(page.getByText('CHỜ THANH TOÁN',{exact:true})).toBeVisible();
    const payment=await order.json();
    const paid=await page.request.post(api+'/payments/'+payment.id+'/confirm',{headers,data:{idempotencyKey:randomUUID(),amount:150000}});
    expect(paid.status()).toBe(200);
    await page.getByRole('button',{name:'Trang chủ',exact:true}).click();
    await expect(page.getByText(pack.name,{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Cá nhân',exact:true}).click();
    await expect(page.getByText(pack.name,{exact:true})).toBeVisible();
    await expect(page.getByText('ĐANG HIỆU LỰC',{exact:true})).toBeVisible();
    await expect(page.getByText(phone,{exact:true})).toBeVisible();
    await expect(page.getByText('1998-05-20',{exact:true})).toBeVisible();
    await expect(page.getByText('TP.HCM',{exact:true})).toBeVisible();
    await page.route('**/api/auth/membership',r=>r.abort());
    await page.getByRole('button',{name:'Tải lại hồ sơ',exact:true}).click();
    await expect(page.getByText(/Không tải được gói tập mới nhất/)).toBeVisible();
    await expect(page.getByText(pack.name,{exact:true})).toBeVisible();
    await expect(page.getByText('CHƯA ĐĂNG KÝ',{exact:true})).toHaveCount(0);
    await page.unroute('**/api/auth/membership');
    await page.getByRole('button',{name:'Tải lại hồ sơ',exact:true}).click();
    await expect(page.getByText(/Không tải được gói tập mới nhất/)).toHaveCount(0);
    await expect(page.getByText('ĐANG HIỆU LỰC',{exact:true})).toBeVisible();
  } finally {await db.$disconnect();}
});

test('Profile does not present a failed membership request as no package',async({page})=>{
  const f=await checkInFixture(true);
  await signIn(page,f);
  await page.route('**/api/auth/membership',r=>r.abort());
  await page.getByRole('button',{name:'Cá nhân',exact:true}).click();
  await expect(page.getByText('Chưa tải được thông tin gói tập.',{exact:true})).toBeVisible();
  await expect(page.getByText('CHƯA ĐĂNG KÝ',{exact:true})).toHaveCount(0);
  await page.unroute('**/api/auth/membership');
  await page.getByRole('button',{name:'Tải lại hồ sơ',exact:true}).click();
  await expect(page.getByText('ĐANG HIỆU LỰC',{exact:true})).toBeVisible();
});
