import { expect, test } from '@playwright/test';
import { a11y, quill } from './helpers';

// PRD §2, the AI program lead (Priya): the scope block first, create a use case, name its owner and sponsor, then the
// portfolio says what is stuck and why. Against the Quillfeather seed (scripts/uptake-seed.ts).
test('lead: create, name owner and sponsor, read the portfolio', async ({ page }) => {
  await quill(page, 'priya');
  await expect(page.getByRole('heading', { name: 'Scope and honesty' })).toBeVisible(); // AC-18: the demo's first page
  await expect(page.locator('main')).toContainText('It holds synthetic data only, and no organisation has used it.');

  await page.getByRole('navigation').getByRole('link', { name: 'Use cases' }).click();
  const name = `Lead path ${Date.now()}`;
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create use case' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  await page.getByLabel('Business owner').selectOption({ label: 'Marcus Oyelaran' });
  await page.getByRole('button', { name: 'Save business owner' }).click();
  await expect(page.getByRole('definition').filter({ hasText: 'Marcus Oyelaran' })).toBeVisible();
  await page.getByLabel('Executive sponsor').selectOption({ label: 'Dana Whitcombe' });
  await page.getByRole('button', { name: 'Save executive sponsor' }).click();
  await expect(page.getByRole('definition').filter({ hasText: 'Dana Whitcombe' })).toBeVisible();
  await a11y(page);

  await page.getByRole('navigation').getByRole('link', { name: 'Portfolio' }).click();
  await expect(page.getByRole('heading', { name: /^Stuck \(\d+\)$/ })).toBeVisible();
  const stuck = page.locator('main table').filter({ hasText: 'Warehouse pick-list summaries' });
  for (const uc of ['Supplier email triage', 'Demand forecast drafts', 'Contract clause search', 'Warehouse pick-list summaries']) {
    await expect(stuck.getByRole('link', { name: uc })).toBeVisible();
  }
  // AC-13: stuck with no open blocker is called out by name of its count, never hidden.
  await expect(page.locator('main')).toContainText('(stuck_untagged)');
  await expect(page.locator('main')).toContainText('(no_roster)');
  await expect(page.getByText('Roster seats, not unique people')).toBeVisible();
  await a11y(page);
});
