// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PdfLoader } from './index';
import { buildPredefinedCMapPdf, PREDEFINED_CMAP_CASES } from './testUtils';

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'pdf-cmap-'));
});

afterAll(() => rm(dir, { force: true, recursive: true }));

describe('PDF text in a predefined CJK character map', () => {
  it.each(PREDEFINED_CMAP_CASES)('keeps $text encoded with $encoding', async (testCase) => {
    const filePath = path.join(dir, `${testCase.encoding}.pdf`);
    await writeFile(filePath, buildPredefinedCMapPdf([testCase]));

    const pages = await new PdfLoader().loadPages(filePath);

    expect(pages.map((page) => page.pageContent)).toEqual([`${testCase.text}\nTotal 12,800`]);
  });
});
