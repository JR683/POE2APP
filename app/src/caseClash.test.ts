// O8a-FIX: Windows finds files without looking at upper and lower case, so an import of './PobCheck' can load pobCheck.ts.
// No two files in one folder may have names that differ only in case once the extension is taken off.
import { describe, expect, it } from 'vitest';

const FILES = Object.keys(import.meta.glob(['/src/**/*.{ts,tsx,js,jsx,mjs,mts,json,css}']));
const EXT = /\.(ts|tsx|js|jsx|mjs|mts|json|css)$/;

function clashes(files: string[]): string[] {
  const seen = new Map<string, string>();
  const out: string[] = [];
  for (const f of files) {
    const stem = f.replace(EXT, '');
    const was = seen.get(stem.toLowerCase());
    if (was === undefined) seen.set(stem.toLowerCase(), stem);
    else if (was !== stem) out.push(`${was} and ${stem}`);
  }
  return out;
}

describe('O8a-FIX: no file names that differ only in case', () => {
  it('reads the project files', () => {
    expect(FILES).toContain('/src/offence/pobCheck.ts');
    expect(FILES).toContain('/src/offence/PobCheckCard.tsx');
    expect(FILES.length).toBeGreaterThan(100);
  });

  it('finds the clash O8a had: pobCheck.ts and PobCheck.tsx in one folder', () => {
    expect(clashes(['/src/offence/pobCheck.ts', '/src/offence/PobCheck.tsx'])).toEqual([
      '/src/offence/pobCheck and /src/offence/PobCheck',
    ]);
  });

  it('allows the same name with another extension, a test file and a longer name', () => {
    const ok = ['/src/offence/pobCheck.ts', '/src/offence/pobCheck.test.ts', '/src/offence/PobCheckCard.tsx', '/src/a/x.ts', '/src/b/X.ts'];
    expect(clashes(ok)).toEqual([]);
  });

  it('the project has no such clash', () => {
    expect(clashes(FILES)).toEqual([]);
  });
});
