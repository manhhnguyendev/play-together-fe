import fs from 'fs';
import path from 'path';

/**
 * One cache key must have one data shape.
 *
 * The dashboard tile and the pending-money screen used to share `unActiveBalances` while one cached
 * the list envelope and the other cached `envelope.content`. Whichever screen mounted first won the
 * cache, and the other read `.content` off an array (or called `.reduce` on an object) — a list that
 * contradicted the number tapped to reach it. React Query cannot see that: the key is identical, the
 * value is not. So the rule is checked over the source instead.
 */
type Usage = { file: string; line: number; shape: string; fn: string };

const ROOT = path.join(__dirname, '..', '..');

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'generated' || entry.name === 'node_modules') continue;
      out.push(...listSourceFiles(full));
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/** Reads the body of the `queryFn` property, respecting nested brackets. */
function readQueryFn(source: string, from: number): string | null {
  const start = source.indexOf('queryFn', from);
  if (start < 0) return null;
  const colon = source.indexOf(':', start + 'queryFn'.length);
  if (colon < 0) return null;
  let i = colon + 1;
  const isSpace = (c: string) => /\s/.test(c);

  // Walk past the arrow signature: the first `=>` that is not inside brackets.
  let depth = 0;
  let bodyStart = -1;
  for (let j = i; j < source.length; j += 1) {
    const c = source[j];
    if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) {
        // the closer belongs to the useQuery({ ... }) call, not to this value
        bodyStart = j;
        break;
      }
      depth -= 1;
    } else if (depth === 0 && c === '=' && source[j + 1] === '>') {
      bodyStart = j + 2;
      break;
    } else if (depth === 1 && (c === ',' || c === ':')) {
      // a plain reference such as `queryFn: fetchThings` never reaches here
      break;
    }
  }
  if (bodyStart < 0) return null;

  let k = bodyStart;
  while (k < source.length && isSpace(source[k])) k += 1;
  if (source[k] === '{') {
    let nested = 0;
    const open = k;
    for (; k < source.length; k += 1) {
      const c = source[k];
      if (c === '{') nested += 1;
      else if (c === '}') {
        nested -= 1;
        if (nested === 0) return source.slice(open + 1, k);
      }
    }
    return null;
  }
  // expression body: read until the property separator at depth zero
  let open = 0;
  const begin = k;
  for (; k < source.length; k += 1) {
    const c = source[k];
    if (c === '(' || c === '[' || c === '{') open += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (open === 0) break;
      open -= 1;
    } else if (c === ',' && open === 0) break;
  }
  return source.slice(begin, k);
}

function shapeOf(fn: string): 'array' | 'whole response' {
  return /\.content\b/.test(fn) ? 'array' : 'whole response';
}

/** End index (exclusive) of the `{ ... }` object that opens at `open`. */
function matchBrace(source: string, open: number): number {
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    const c = source[i];
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return source.length;
}

const dropped: string[] = [];
let scannedBlocks = 0;
let declaredCalls = 0;

function collectUsages(): Map<string, Usage[]> {
  const byKey = new Map<string, Usage[]>();
  for (const file of listSourceFiles(ROOT)) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    declaredCalls +=
      (source.match(/\buse(?:[iI]nfinite)?Query\(/g) ?? []).length;
    // Only the options object of a query counts: an `invalidateQueries({ queryKey })` elsewhere in
    // the same file must not be paired with this file's next queryFn.
    for (const call of source.matchAll(/\buse(?:[iI]nfinite)?Query\(\s*\{/g)) {
      const open = source.indexOf('{', (call.index ?? 0) + call[0].length - 1);
      const options = source.slice(open, matchBrace(source, open));
      scannedBlocks += 1;
      const keyMatch = [...options.matchAll(/queryKey:\s*queryKeys((?:\.[A-Za-z_$][\w$]*)+)/g)][0];
      if (!keyMatch) continue;
      const line = source.slice(0, open).split('\n').length;
      const queryFn = readQueryFn(options, keyMatch.index + keyMatch[0].length);
      if (!queryFn) {
        dropped.push(`${rel}:${line} ${keyMatch[0]}`);
        continue;
      }
      const key = `queryKeys${keyMatch[1]}`;
      const usages = byKey.get(key) ?? [];
      usages.push({ file: rel, line, shape: shapeOf(queryFn), fn: queryFn.replace(/\s+/g, ' ').slice(0, 120) });
      byKey.set(key, usages);
    }
  }
  return byKey;
}

describe('one cache key, one data shape', () => {
  const byKey = collectUsages();

  // A scanner that quietly stops parsing is worse than no scanner: it reports "clean" for a bug it
  // can no longer see. These assertions fail loudly if the source grows past what the reader handles.
  it('reads every query call written in the app', () => {
    expect(dropped).toEqual([]);
    expect(scannedBlocks).toBe(declaredCalls);
  });

  it('every shared query key is fetched the same way by all its screens', () => {
    const conflicts: string[] = [];
    for (const [key, usages] of byKey) {
      if (usages.length < 2) continue;
      const shapes = new Set(usages.map((usage) => usage.shape));
      if (shapes.size > 1) {
        conflicts.push(
          `${key} is cached as ${[...shapes].join(' and ')}:\n` +
            usages.map((u) => `    ${u.file}:${u.line} -> ${u.shape} (${u.fn})`).join('\n'),
        );
      }
    }
    expect(conflicts).toEqual([]);
  });
});
