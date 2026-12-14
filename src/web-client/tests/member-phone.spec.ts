import {test,expect} from '@playwright/test';
import {randomInt} from 'node:crypto';
import {checkInFixture} from '../../backend/test/check-in-fixture';

test('Admin adds phone to an existing email-only member, persists it and sees validation',async({page})=>{
  const f=await checkInFixture(false);
  await page.goto('/#/login');
  await page.getByLabel('Email hoặc số điện thoại',{exact:true}).fill('admin@fithub.vn');
  await page.getByLabel('Mật khẩu',{exact:true}).fill(process.env.SEED_PASSWORD!);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Hội viên',exact:true})).toBeVisible();
  await page.goto(`/#/members/${f.memberId}/edit`);
  const phone=page.getByLabel('Số điện thoại',{exact:true});
  await expect(phone).toBeEditable();
  const number='09'+randomInt(10000000,100000000);
  await phone.fill(number);
  const saved=page.waitForResponse(r=>r.url().endsWith('/api/members/'+f.memberId)&&r.request().method()==='PATCH');
  await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
  expect((await saved).status()).toBe(200);
  await page.goto(`/#/members/${f.memberId}/edit`);
  await expect(phone).toHaveValue(number);
  await phone.fill('123');
  await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
  await expect(phone).toHaveAttribute('aria-invalid','true');
});
