import { execSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';

// Phase 3 through the production build: a lead creates a use case, keeps its roster, checks in, and reads the
// portfolio. AC-12 and AC-14 on screen; AC-17's automated pass (labels, keyboard, nothing by colour alone).
test.beforeAll(() => { execSync('npm run seed:demo:test'); });

async function signIn(page: Page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'owner@acme.demo.test' }).click();
  await page.getByRole('link', { name: 'Acme Studio' }).click();
}

/** AC-17: every visible control has an accessible name, and every enabled one is reachable by Tab. */
async function a11y(page: Page) {
  const unlabelled = await page.locator('input:not([type=hidden]), select, textarea, button').evaluateAll((els) =>
    els.filter((e) => {
      const c = e as HTMLInputElement;
      const named = (c.labels?.length ?? 0) > 0 || !!c.getAttribute('aria-label') || (e.tagName === 'BUTTON' && !!e.textContent?.trim());
      return !named;
    }).map((e) => e.outerHTML.slice(0, 80)),
  );
  expect(unlabelled).toEqual([]);
  const notTabbable = await page.locator('a[href], input:not([type=hidden]), select, textarea, button').evaluateAll((els) =>
    els.filter((e) => !(e as HTMLInputElement).disabled && (e as HTMLElement).tabIndex < 0).length,
  );
  expect(notTabbable).toBe(0);
}

test('a lead runs a use case from creation to check-in, and the portfolio says what is missing', async ({ page }) => {
  await signIn(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Use cases' }).click();
  await a11y(page);
  const name = `E2E assistant ${Date.now()}`;
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create use case' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  // AC-14: no roster, so no rate: — and the status in words, never 0%.
  await expect(page.getByText('— (NO_ROSTER)')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('0.0%');
  await a11y(page);

  // A refusal shows every code in order, by keyboard alone.
  await page.getByLabel('Move to').selectOption('pilot');
  await page.getByLabel('Move to').focus();
  await page.keyboard.press('Tab'); // effective on
  await page.keyboard.press('Tab'); // note
  await page.keyboard.press('Tab'); // submit
  await page.keyboard.press('Enter');
  // Next's route announcer is role=alert too, so the form's alert is found by its text.
  await expect(page.getByRole('alert').filter({ hasText: 'OWNER_REQUIRED' })).toContainText(/OWNER_REQUIRED: .* · SPONSOR_REQUIRED: .* · ROSTER_REQUIRED: /);

  await page.getByLabel('Person', { exact: true }).fill('Ada Example');
  await page.getByRole('button', { name: 'Add to roster' }).click();
  await expect(page.getByRole('cell', { name: 'Ada Example' })).toBeVisible();

  // AC-12: one form; the count refusal names the roster size.
  const today = await page.getByLabel('Period end').inputValue();
  await page.getByLabel('Period start').fill(today);
  await page.getByLabel(/How many of the people on the roster/).fill('3');
  await page.getByLabel('Note', { exact: true }).first().fill('Two reps tried it.');
  await page.getByRole('button', { name: 'Record check-in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'COUNT_EXCEEDS_ROSTER' })).toContainText('the 1 person on the roster');
  await page.getByLabel(/How many of the people on the roster/).fill('1');
  await page.getByRole('button', { name: 'Record check-in' }).click();
  await expect(page.getByText('100.0% (OK, 1 of 1 reported active)')).toBeVisible();

  // The assist: labelled as a suggestion with its source.
  await expect(page.getByRole('heading', { name: /Summary of the notes \(suggestion, from the (fake model|template, no model)\)/ })).toBeVisible();

  // AC-13 on screen: a use case with no roster is named under the pooled number.
  await page.getByRole('navigation').getByRole('link', { name: 'Portfolio' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Portfolio' })).toBeVisible();
  await expect(page.getByText('Roster seats, not unique people')).toBeVisible();
  await a11y(page);

  await page.getByRole('navigation').getByRole('link', { name: 'Rules' }).click();
  await expect(page.getByRole('heading', { name: /Stall limits \(illustrative/ })).toBeVisible();
  await a11y(page);

  await page.getByRole('navigation').getByRole('link', { name: 'My training' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My training' })).toBeVisible();
  await a11y(page);
});
