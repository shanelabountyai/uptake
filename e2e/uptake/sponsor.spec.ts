import { expect, test } from '@playwright/test';
import { a11y, openUseCase, quill } from './helpers';

// PRD §2, the executive sponsor (Dana) on "Demand forecast drafts": reads it, opens a blocker, and cannot change its
// stage (the page is read only for her; AC-15's refusal itself is tested in tests/uptake-db/phase3.test.ts).
test('sponsor: read, open a blocker, no stage change', async ({ page }) => {
  await quill(page, 'dana');
  await openUseCase(page, 'Demand forecast drafts');
  await expect(page.getByText('Stuck: flagged')).toBeVisible();
  await expect(page.getByText(/\d+ days in this stage \(limit \d+\) STALE_STAGE/)).toBeVisible();
  await expect(page.getByText("Read only: only this use case's owner or a lead can change it.")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change stage' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Record check-in' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Accept summary' })).toHaveCount(0); // D-094
  await expect(page.getByRole('button', { name: 'Change type' })).toHaveCount(0); // D-091: owner and lead only

  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption({ label: 'People' });
  await page.getByLabel('Title').last().fill('Planners were not told the draft exists');
  await page.getByRole('button', { name: 'Open blocker' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Planners were not told the draft exists' })).toContainText('open');
  await a11y(page);
});
