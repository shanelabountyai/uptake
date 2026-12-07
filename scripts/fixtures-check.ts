// npm run fixtures:check — the golden files match golden/SHA256SUMS, and fixtures/ has no uncommitted change.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'fixtures/golden';
const problems: string[] = [];

const listed = new Map(
  readFileSync(join(DIR, 'SHA256SUMS'), 'utf8')
    .trim()
    .split('\n')
    .map((l) => l.split(/\s+/))
    .map(([hash, name]) => [name!, hash!]),
);
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
for (const f of files) {
  const hash = createHash('sha256').update(readFileSync(join(DIR, f))).digest('hex');
  if (!listed.has(f)) problems.push(`${f}: not in SHA256SUMS`);
  else if (listed.get(f) !== hash) problems.push(`${f}: hash ${hash.slice(0, 12)} does not match SHA256SUMS ${listed.get(f)!.slice(0, 12)}`);
}
for (const name of listed.keys()) if (!files.includes(name)) problems.push(`${name}: listed in SHA256SUMS but missing`);

const dirty = execFileSync('git', ['status', '--porcelain', '--', 'fixtures'], { encoding: 'utf8' }).trim();
if (dirty) problems.push(`uncommitted changes under fixtures/:\n${dirty}`);

for (const p of problems) console.error(p);
console.log(`fixtures:check: ${files.length} files, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
