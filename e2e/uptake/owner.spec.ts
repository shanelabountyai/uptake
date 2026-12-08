import { expect, test } from '@playwright/test';
import { a11y, openUseCase, quill } from './helpers';

// PRD §2, the use-case owner (Marcus) on "Quote follow-up drafts", which the seed leaves in idea with nothing else:
// keep the roster, check in, move the stage, open a blocker.
test('owner: roster, check-in, stage, blocker', async ({ page }) => {
  await quill(page, 'marcus');
  await openUseCase(page, 'Quote follow-up drafts');

  for (const person of ['Calla Brightwell', 'Doran Pike']) {
    await page.getByLabel('Person', { exact: true }).fill(person);
    await page.getByRole('button', { name: 'Add to roster' }).click();
    await expect(page.getByRole('rowheader', { name: person })).toBeVisible();
  }

  const today = await page.getByLabel('Period end').inputValue();
  await page.getByLabel('Period start').fill(today);
  await page.getByLabel(/How many of the people on the roster/).fill('1');
  await page.getByLabel('Note', { exact: true }).first().fill('Calla sent two follow-ups from the draft.');
  await page.getByRole('button', { name: 'Record check-in' }).click();
  await expect(page.getByText('50.0% · Fresh report OK (1 of 2 reported active)')).toBeVisible();

  await page.getByLabel('Move to').selectOption('pilot');
  await page.getByRole('button', { name: 'Change stage' }).click();
  await expect(page.locator('dt:text-is("Stage") + dd')).toHaveText('Pilot');

  await page.getByRole('combobox', { name: 'Type', exact: true }).selectOption({ label: 'Process' });
  await page.getByLabel('Title').last().fill('Quotes go out from two systems');
  await page.getByRole('button', { name: 'Open blocker' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Quotes go out from two systems' })).toContainText('open');
  await a11y(page);
});
