import { expect, test } from '@playwright/test';

test('未登录访问业务页：落到登录页并保留 redirect', async ({ page }) => {
  await page.goto('/workbench');
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await expect(page.getByRole('button', { name: '登录' })).toBeVisible();
});

test('1440x900 下登录卡片可见（外壳与字体没崩）', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('.login__card')).toBeVisible();
});
