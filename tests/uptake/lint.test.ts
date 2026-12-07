// The lint's own tests (D-046): every false positive it once had, and every thing it must catch.
import { describe, expect, it } from 'vitest';
import { scan } from '../../scripts/uptake-lint';

const F = 'src/lib/uptake/x.ts';
const ok = (src: string) => expect(scan(src, F)).toEqual([]);
const bad = (src: string, what: string) => expect(scan(src, F).join('\n')).toContain(what);

describe('uptake:lint catches', () => {
  it('Date, Math.random, Math.round, process, fetch', () => {
    bad('const t = Date.now();', 'Date');
    bad('new Date()', 'Date');
    bad('const r = Math.random();', 'Math.random');
    bad('Math.round(x)', 'Math.round');
    bad('process.env.X', 'process');
    bad('await fetch(u)', 'fetch');
  });
  it('float helpers and literals', () => {
    bad('parseFloat(s)', 'parseFloat');
    bad('x.toFixed(1)', 'toFixed');
    bad('Number(s)', 'Number(');
    bad('const h = 0.5;', 'decimal literal');
    bad('const h = .5;', 'decimal literal');
    bad('const h = 1e3;', 'exponent literal');
  });
  it('division, including inside a template interpolation, but not in int.ts', () => {
    bad('const h = a / b;', 'division');
    bad('const h = (a + b) / 2;', 'division');
    bad('x /= 2;', 'division');
    bad('const s = `${a / b}%`;', 'division');
    expect(scan('return (n - (n % d)) / d;', 'src/lib/uptake/int.ts')).toEqual([]);
  });
  it('imports from outside the engine directory', () => {
    bad("import { db } from '@/core/db';", '@/core/db');
    bad("import fs from 'node:fs';", 'node:fs');
    bad("import x from '../../app/x';", '../../app/x');
    bad("import 'next/server';", 'next/server');
    bad("export { a } from 'react';", 'react');
    bad('const m = require("x");', 'require(');
    bad('const m = await import("x");', 'import(');
  });
});

describe('uptake:lint does not flag', () => {
  it('words in comments and strings', () => {
    ok('// Date / process / 0.5\nconst a = 1;');
    ok('/* fetch(1 / 2) */ const a = 1;');
    ok("const code = 'BAD_DATE'; const s = \"a/b 1.5\";");
    ok('const s = `period / ${n} Date 2.5`;');
  });
  it('regex literals, member access and longer identifiers', () => {
    ok('const SHAPE = /^(\\d{4})-(\\d{2})$/;');
    ok("const t = s.match(/[a-z0-9]+/g) ?? [];");
    ok("const ok = z.string().regex(/^[a-z]+$/, 'x');");
    ok('const stageDate = 1; const processed = 2; const prefetch = 3;');
    ok('const v = a.b.c; const k = x[0].y;');
    ok('Number.isSafeInteger(n)');
  });
  it('relative imports inside the directory and zod', () => {
    ok("import { z } from 'zod';");
    ok("import { floorDiv } from './int';");
    ok("import type { Day } from './days';");
  });
  it('keeps line numbers across block comments and templates', () => {
    expect(scan('/* a\nb */\nconst h = 0.5;', F)).toEqual([`${F}:3: decimal literal is not allowed in src/lib/uptake`]);
    expect(scan('const s = `a\nb`;\nconst h = 0.5;', F)).toEqual([`${F}:3: decimal literal is not allowed in src/lib/uptake`]);
  });
});
