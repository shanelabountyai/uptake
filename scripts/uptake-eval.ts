// npm run uptake:eval — every golden case, one line each, totals per file and overall; exit 1 on any difference.
import { FILES, runAll } from './uptake-golden';

const results = runAll();
for (const r of results) {
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id}`);
  if (!r.pass) console.log(`     expected ${JSON.stringify(r.expected)}\n     got      ${JSON.stringify(r.got)}`);
}
for (const f of FILES) {
  const mine = results.filter((r) => r.file === f);
  console.log(`${f}: ${mine.filter((r) => r.pass).length}/${mine.length}`);
}
const failed = results.filter((r) => !r.pass).length;
console.log(`uptake:eval: ${results.length - failed}/${results.length} golden cases pass${failed ? `, ${failed} FAIL` : ''}`);
process.exit(failed ? 1 : 0);
