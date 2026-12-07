import { expect, test } from '@playwright/test';
import { a11y, openUseCase, quill } from './helpers';

// PRD §2, the participant (Tomasz): My training lists his seats; he marks his own; he has no control over anyone
// else's seat (AC-15's refusal itself is tested in tests/uptake-db/phase3.test.ts).
test('participant: my training, and no say over another seat', async ({ page }) => {
  await quill(page, 'tomasz');
  await page.getByRole('navigation').getByRole('link', { name: 'My training' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Invoice matching assistant' })).toContainText(/trained \d{4}-/);
  await a11y(page);
  await page.getByRole('button', { name: 'Mark trained for Supplier email triage' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Supplier email triage' })).toContainText(/trained \d{4}-/);
  await expect(page.getByRole('button', { name: /Mark trained for/ })).toHaveCount(0);

  await openUseCase(page, 'Supplier email triage');
  await expect(page.getByRole('row').filter({ hasText: 'Owen Faraday' })).toContainText('not yet');
  await expect(page.getByRole('button', { name: /Record training for/ })).toHaveCount(0);
  await expect(page.getByText("Read only: only this use case's owner or a lead can change it.")).toBeVisible();
});
