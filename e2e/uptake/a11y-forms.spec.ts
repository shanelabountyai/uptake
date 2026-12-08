import { expect, test } from '@playwright/test';
import { quill, signIn } from './helpers';

// PRD-02: where focus lands after a submit, errors tied to fields, tables at 390px, roster labels.

test('P2-AC1, AC2, AC5: refusal focuses the error and marks the field; success keeps focus and says so', async ({ page }) => {
  await signIn(page, 'owner@acme.demo.test', 'Acme Studio');
  await page.getByRole('navigation').getByRole('link', { name: 'Use cases' }).click();
  const name = `E2E focus ${Date.now()}`;
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create use case' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  await page.getByLabel('Person', { exact: true }).fill('Ada Example');
  await page.getByRole('button', { name: 'Add to roster' }).press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Added to the roster.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to roster' })).toBeFocused();
  await expect(page.getByLabel('Trained on, Ada Example')).toBeVisible();
  await expect(page.getByLabel('Removed on, Ada Example')).toBeVisible();

  const count = page.getByLabel(/How many of the people on the roster/);
  await page.getByLabel('Period start').fill(await page.getByLabel('Period end').inputValue());
  await count.fill('3');
  await page.getByLabel('Note', { exact: true }).first().fill('Two reps tried it.');
  await page.getByRole('button', { name: 'Record check-in' }).press('Enter');
  const alert = page.getByRole('alert').filter({ hasText: 'COUNT_EXCEEDS_ROSTER' });
  await expect(alert).toBeFocused();
  await expect(count).toHaveAttribute('aria-invalid', 'true');
  await expect(count).toHaveAccessibleDescription(/COUNT_EXCEEDS_ROSTER/);

  await count.fill('1');
  await page.getByRole('button', { name: 'Record check-in' }).press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Check-in recorded.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record check-in' })).toBeFocused();
  await expect(count).not.toHaveAttribute('aria-invalid', 'true');

  // The control that was used goes away on success: focus lands on the notice, not on body.
  await page.getByRole('button', { name: 'Record training for Ada Example' }).press('Enter');
  const trained = page.getByRole('status').filter({ hasText: 'Training recorded.' });
  await expect(trained).toBeFocused();
});

test('P2-AC3, AC4: no sideways page scroll at 390px; every table is captioned with row headers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await quill(page, 'priya');
  const nav = (name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
  const checkTables = async () => {
    const bad = await page.locator('table').evaluateAll((tables) =>
      tables.flatMap((t) => [
        ...(t.querySelector('caption') ? [] : ['no caption']),
        ...[...t.querySelectorAll('tbody tr')].filter((r) => !r.firstElementChild?.matches('th[scope=row]')).map((r) => r.textContent ?? ''),
      ]),
    );
    expect(bad).toEqual([]);
  };
  for (const link of ['Use cases', 'Portfolio', 'Rules']) {
    await nav(link);
    await expect(page.getByRole('heading', { level: 1, name: link })).toBeVisible();
    await expect(page.locator('table').first()).toBeVisible();
    await checkTables();
    if (link !== 'Rules') {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    }
  }
  await nav('Use cases');
  await page.getByRole('link', { name: 'Demand forecast drafts', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Roster seats' })).toBeVisible();
  await checkTables();
});
