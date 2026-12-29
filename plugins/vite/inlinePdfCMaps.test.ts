// @vitest-environment node
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readCMap } from '../../packages/file-loaders/src/loaders/pdf/cMapData';
import { inlinePdfCMaps } from './inlinePdfCMaps';

const modulePath = path.resolve(
  __dirname,
  '../../packages/file-loaders/src/loaders/pdf/cMapData.ts',
);

describe('inlinePdfCMaps', () => {
  it('leaves every other module alone', () => {
    expect(inlinePdfCMaps().load(path.join(path.dirname(modulePath), 'document.ts'))).toBeNull();
  });

  it('serves the same bytes as pdfjs-dist for every character map', async () => {
    const { code } = inlinePdfCMaps().load(modulePath)!;
    const inlined = (await import(
      /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
    )) as { readCMap: typeof readCMap };

    const directory = path.join(
      path.dirname(createRequire(modulePath).resolve('pdfjs-dist/package.json')),
      'cmaps',
    );
    const names = readdirSync(directory)
      .filter((file) => file.endsWith('.bcmap'))
      .map((file) => path.basename(file, '.bcmap'));

    expect(names).toContain('90ms-RKSJ-H');
    for (const name of names) {
      const [actual, expected] = await Promise.all([inlined.readCMap(name), readCMap(name)]);
      expect(Buffer.compare(actual, expected), name).toBe(0);
    }
    await expect(inlined.readCMap('../secret')).rejects.toThrow('Unknown character map');
  });
});
