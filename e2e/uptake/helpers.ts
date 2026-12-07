import { expect, type Page } from '@playwright/test';

/** Sign in through /demo as a seeded account and open its org. */
export async function signIn(page: Page, email: string, org: string) {
  await page.goto('/demo');
  await page.getByRole('button', { name: email }).click();
  await page.getByRole('link', { name: org }).click();
}

export const quill = (page: Page, who: 'priya' | 'marcus' | 'hollis' | 'dana' | 'tomasz') =>
  signIn(page, `${who}@quillfeather.example.com`, 'Quillfeather Supply');

export async function openUseCase(page: Page, name: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Use cases' }).click();
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

/** AC-17: every visible control has an accessible name, and every enabled one is reachable by Tab. */
export async function a11y(page: Page) {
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
