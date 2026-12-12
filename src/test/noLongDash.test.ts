/**
 * Owner rule: no long dash (U+2014) in anything the app shows or prints.
 * Comments may keep it; strings and screen text may not.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DASH = String.fromCharCode(0x2014);
function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

describe('No long dash on screen or in PDFs', () => {
  it('no source line outside comments contains a long dash', () => {
    const found: string[] = [];
    for (const file of files('src')) {
      let inBlock = false;
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const trimmed = line.trim();
        const blockStart = line.includes('/*') && !line.includes('*/');
        if (inBlock || /^(\/\/|\*|\/\*|\{\/\*)/.test(trimmed)) {
          if (blockStart) inBlock = true;
          if (line.includes('*/')) inBlock = false;
          return;
        }
        if (blockStart) inBlock = true;
        const comment = line.search(/(?<![:"'`])\/\//);
        const code = comment >= 0 ? line.slice(0, comment) : line;
        if (code.includes(DASH)) found.push(`${file}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
