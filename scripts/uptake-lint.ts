// npm run uptake:lint — the engines stay pure and integer-only (AC-2, AC-3, D-046). Scans src/lib/uptake/**/*.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = 'src/lib/uptake';

/** A regex literal may start here when the code before it ends in an operator or keyword, not a value. */
const regexMayStart = (code: string) => {
  const t = code.trimEnd();
  return t === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(t) || /\b(return|typeof|case|in|of|void|delete|throw|new|yield|await)$/.test(t);
};

/**
 * The source with comments, string and template text, and regex literals removed, newlines kept (so line numbers hold).
 * With keepStrings, string literals stay (for reading import specifiers).
 */
export function strip(src: string, keepStrings = false): string {
  let out = '';
  let i = 0;
  let depth = 0;
  const holes: number[] = []; // brace depth at each open `${`
  const template = () => {
    while (i < src.length) {
      const c = src[i]!;
      if (c === '\\') i += 2;
      else if (c === '`') {
        i++;
        out += '``';
        return;
      } else if (c === '$' && src[i + 1] === '{') {
        i += 2;
        holes.push(depth);
        out += '`${';
        return;
      } else {
        if (c === '\n') out += '\n';
        i++;
      }
    }
  };
  while (i < src.length) {
    const c = src[i]!;
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : end + 2;
      out += src.slice(i, stop).replace(/[^\n]/g, '');
      i = stop;
    } else if (c === '"' || c === "'") {
      const start = i++;
      while (i < src.length && src[i] !== c && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      i++;
      out += keepStrings ? src.slice(start, i) : c + c;
    } else if (c === '`') {
      i++;
      template();
    } else if (c === '}' && holes.length && holes[holes.length - 1] === depth) {
      holes.pop();
      out += '}';
      i++;
      template();
    } else if (c === '/' && regexMayStart(out)) {
      i++;
      let inClass = false;
      while (i < src.length && src[i] !== '\n') {
        const r = src[i]!;
        if (r === '\\') i++;
        else if (inClass) inClass = r !== ']';
        else if (r === '[') inClass = true;
        else if (r === '/') break;
        i++;
      }
      i++;
      while (/[a-z]/i.test(src[i] ?? '')) i++;
      out += 'RE';
    } else {
      if (c === '{') depth++;
      if (c === '}') depth--;
      out += c;
      i++;
    }
  }
  return out;
}

const BANNED: [RegExp, string][] = [
  [/\bDate\b/, 'Date'],
  [/\bMath\.random\b/, 'Math.random'],
  [/\bMath\.round\b/, 'Math.round'],
  [/\bprocess\b/, 'process'],
  [/\bfetch\b/, 'fetch'],
  [/\bparseFloat\b/, 'parseFloat'],
  [/\btoFixed\b/, 'toFixed'],
  [/\bNumber\s*\(/, 'Number('],
  [/\brequire\s*\(/, 'require('],
  [/\bimport\s*\(/, 'import('],
  [/(?<![\w$.])\d+\.\d|(?<![\w$.\d])\.\d/, 'decimal literal'],
  [/(?<![\w$.])\d+[eE][+-]?\d/, 'exponent literal'],
];

/** Problems in one engine file, as `file:line: message`. `file` is relative to the repository root. */
export function scan(src: string, file: string): string[] {
  const problems: string[] = [];
  const code = strip(src).split('\n');
  code.forEach((line, k) => {
    for (const [re, what] of BANNED) if (re.test(line)) problems.push(`${file}:${k + 1}: ${what} is not allowed in ${DIR}`);
    if (line.includes('/') && !file.endsWith(`${sep}int.ts`) && !file.endsWith('/int.ts'))
      problems.push(`${file}:${k + 1}: the division operator is allowed only in int.ts (use floorDiv)`);
  });
  strip(src, true)
    .split('\n')
    .forEach((line, k) => {
      for (const m of line.matchAll(/(?:\bfrom|^\s*import)\s*(['"])([^'"]+)\1/g)) {
        const spec = m[2]!;
        const inside = spec.startsWith('.') && !relative(DIR, join(file, '..', spec)).startsWith('..');
        if (spec !== 'zod' && !inside) problems.push(`${file}:${k + 1}: import "${spec}": only relative imports inside ${DIR} and "zod" are allowed`);
      }
    });
  return problems;
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : []));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const all = files(DIR);
  const problems = all.flatMap((f) => scan(readFileSync(f, 'utf8'), f));
  for (const p of problems) console.error(p);
  console.log(`uptake:lint: ${all.length} files, ${problems.length} problems`);
  process.exit(all.length === 0 || problems.length ? 1 : 0);
}
