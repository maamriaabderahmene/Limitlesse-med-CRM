import { test, expect } from '@playwright/test';

/**
 * End-to-end smoke tests for the OpenWA WhatsApp CRM integration.
 *
 * NOTE: Playwright is NOT installed in this environment (only Vitest +
 * supertest are configured per the integration plan). This spec is kept here
 * as the canonical E2E suite and will run once `@playwright/test` is added and
 * browsers are installed (`npx playwright install`). It is excluded from the
 * Vitest run via `test.exclude` in vitest.config.ts so it does not break
 * `npm run test`.
 *
 * Run with:  npx playwright test
 */

const BASE_URL = process.env.E2E_BASE_URL || 'https://mmparapharma-erp.vercel.app';

test.describe('WhatsApp Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('[name="email"]', 'test@limitlessemed.com');
    await page.fill('[name="password"]', 'testpass');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard');
  });

  test('WhatsApp sidebar section is visible', async ({ page }) => {
    await expect(page.locator('text=WhatsApp')).toBeVisible();
    await expect(page.locator('text=Sign In')).toBeVisible();
    await expect(page.locator('text=Templates')).toBeVisible();
    await expect(page.locator('text=Clients')).toBeVisible();
    await expect(page.locator('text=Conversations')).toBeVisible();
  });

  test('SignIn page handles session lifecycle', async ({ page }) => {
    await page.click('text=Sign In');
    await page.waitForURL('**/whatsapp/signin');
    await expect(page.locator('text=Create Session')).toBeVisible();
    await page.click('text=Create Session');
    await expect(page.locator('text=Scan with WhatsApp, OR')).toBeVisible({ timeout: 10000 });
  });

  test('Templates page CRUD', async ({ page }) => {
    await page.click('text=Templates');
    await page.waitForURL('**/whatsapp/templates');
    await page.click('text=New Template');
    await page.fill('[name="name"]', 'Test Template');
    await page.fill('[name="body"]', 'Hi {{name}}, your order {{orderId}} is ready.');
    await page.click('text=Save');
    await expect(page.locator('text=Test Template')).toBeVisible();
    await expect(page.locator('text={{name}}')).toBeVisible();
  });

  test('Conversations page loads chats', async ({ page }) => {
    await page.click('text=Conversations');
    await page.waitForURL('**/whatsapp/conversations');
    await expect(page.locator('[data-testid="conversation-list"]')).toBeVisible();
  });

  test('Send template message from client page', async ({ page }) => {
    await page.goto(`${BASE_URL}/clients`);
    await page.locator('[data-testid="client-row"]').first().click();
    await expect(page.locator('button:has-text("Send")')).toBeVisible();
    await page.click('button:has-text("Send")');
    await page.selectOption('select', 'order_confirmation');
    await page.fill('[placeholder="patient_name"]', 'Test Patient');
    await expect(page.locator('text=Test Patient')).toBeVisible();
  });
});
