import { defineConfig } from '@playwright/test';

// Template port (see ~/.claude/CLAUDE.md port table). Clones get their own via new-project.
const PORT = Number(process.env.PORT ?? 9200);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}` },
  // D-077: uptake's specs re-run the demo seed, which is not safe to run concurrently (Org upsert). They run after the
  // template's specs, never beside them.
  projects: [
    { name: 'template', testIgnore: /uptake\// },
    { name: 'uptake', testMatch: /uptake\/.*\.spec\.ts$/, dependencies: ['template'] },
  ],
  webServer: {
    command: process.env.E2E_DEV ? 'npm run dev:test' : 'npm run e2e:server',
    url: `http://localhost:${PORT}/api/health`,
    env: { DEMO_MODE: '1', SSO_ENABLED: '1' }, // e2e/demo.spec.ts drives /demo; e2e/sso.spec.ts the sso module
    reuseExistingServer: false, // a stale server on this port would test the wrong app
    timeout: 300_000, // a cold production build outruns the 120s default
  },
});
