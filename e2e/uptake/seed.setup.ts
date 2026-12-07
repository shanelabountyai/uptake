import { execSync } from 'node:child_process';
import { test } from '@playwright/test';

// Phase 4: the demo seed runs once, before every uptake spec, because a re-run replaces Quillfeather (D-081) and the
// specs run side by side on it. Each spec acts on its own use case.
test('seed the demo, Quillfeather included', () => {
  execSync('npm run seed:demo:test');
});
