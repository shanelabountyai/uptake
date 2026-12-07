import { defineConfig } from '@playwright/test';

// Template port (see ~/.claude/CLAUDE.md port table). Clones get their own via new-project.
const PORT = Number(process.env.PORT ?? 9200);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  // D-077: the demo seed is not safe to run concurrently (Org upsert), so uptake's specs run after the template's.
  // D-081: uptake seeds once (seed.setup.ts), then its specs run side by side on Quillfeather.
  projects: [
    // D-085: every spec that runs the demo seed gets its own project, chained, so no two seeds overlap.
    { name: 'template', testIgnore: [/e2e\/uptake\//, /e2e\/demo\.spec\.ts$/, /e2e\/security-pages\.spec\.ts$/] },
    { name: 'template-demo', testMatch: /e2e\/demo\.spec\.ts$/, dependencies: ['template'] },
    { name: 'template-security-pages', testMatch: /e2e\/security-pages\.spec\.ts$/, dependencies: ['template-demo'] },
    { name: 'uptake-seed', testMatch: /e2e\/uptake\/seed\.setup\.ts$/, dependencies: ['template-security-pages'] },
    { name: 'uptake', testMatch: /e2e\/uptake\/.*\.spec\.ts$/, dependencies: ['uptake-seed'] },
  ],
  webServer: {
    command: process.env.E2E_DEV ? 'npm run dev:test' : 'npm run e2e:server',
    url: `http://localhost:${PORT}/api/health`,
    env: { DEMO_MODE: '1', SSO_ENABLED: '1' }, // e2e/demo.spec.ts drives /demo; e2e/sso.spec.ts the sso module
    reuseExistingServer: false, // a stale server on this port would test the wrong app
    timeout: 300_000, // a cold production build outruns the 120s default
  },
});
