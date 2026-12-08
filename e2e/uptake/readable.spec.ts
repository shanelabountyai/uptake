import { expect, test } from '@playwright/test';
import { openUseCase, quill } from './helpers';

// PRD-03: words not codes, one current nav link, a skip link first, the tab says uptake.
test('P3-AC1, AC4, AC6, AC7: plain words, glossary, navigation and title', async ({ page }) => {
  await quill(page, 'priya');
  await expect(page).toHaveTitle('uptake');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.getByRole('link', { name: 'Projects' })).toHaveCount(0);

  const noBareCodes = async () => {
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    const text = await page.locator('main').evaluate((main) => {
      const copy = main.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('small').forEach((s) => s.remove());
      document.body.append(copy);
      const t = copy.innerText;
      const cells = [...copy.querySelectorAll('td, th, dd, option')].map((c) => (c.textContent ?? '').trim());
      copy.remove();
      return { t, cells };
    });
    expect(text.t).not.toMatch(/\b(NO_OWNER|STALE_CHECKIN|STALE_STAGE|NO_ROSTER|NO_REPORT|REPORT_STALE|OK|in_use|stuck_untagged|no_roster)\b/);
    expect(text.cells.filter((c) => /^(idea|pilot|scaling|stalled|retired)$/.test(c))).toEqual([]);
  };

  for (const [link, title] of [['Home', 'uptake'], ['Use cases', 'Use cases · uptake'], ['Portfolio', 'Portfolio · uptake'], ['My training', 'My training · uptake'], ['Rules', 'Rules · uptake']] as const) {
    await nav.getByRole('link', { name: link }).click();
    await expect(page).toHaveTitle(title);
    await noBareCodes();
  }
  for (const code of ['NO_OWNER', 'STALE_CHECKIN', 'STALE_STAGE', 'OK', 'NO_ROSTER', 'NO_REPORT', 'REPORT_STALE']) {
    await expect(page.locator('main dt', { hasText: new RegExp(`^${code}$`) })).toHaveCount(1);
  }
  for (const name of ['Warehouse pick-list summaries', 'Contract clause search', 'Buyer meeting notes']) {
    await openUseCase(page, name);
    await noBareCodes();
  }

  await page.reload();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});
