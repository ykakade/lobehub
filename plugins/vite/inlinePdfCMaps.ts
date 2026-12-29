import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

/** The module that reads the character maps from `node_modules` when nothing is bundled. */
export const PDF_CMAP_MODULE = /[/\\]file-loaders[/\\]src[/\\]loaders[/\\]pdf[/\\]cMapData\.ts$/;

/**
 * Source of a drop-in replacement for `cMapData.ts` that carries every predefined CJK character
 * map of pdfjs-dist (about 1.2 MB, 0.6 MB as inlined here).
 *
 * The parse worker, the desktop main process and the CLI all run where pdfjs-dist is not
 * installed, and the CLI travels as a single file, so the maps cannot sit next to the bundle.
 *
 * @param modulePath Path of `cMapData.ts`; pdfjs-dist is resolved from there, so the maps match
 * the version that is bundled.
 */
export const createInlineCMapModule = (modulePath: string): string => {
  const packageJson = createRequire(modulePath).resolve('pdfjs-dist/package.json');
  const directory = path.join(path.dirname(packageJson), 'cmaps');

  const index: Record<string, [start: number, end: number]> = {};
  const contents: Buffer[] = [];
  let offset = 0;
  for (const file of readdirSync(directory).sort()) {
    if (!file.endsWith('.bcmap')) continue;

    const content = readFileSync(path.join(directory, file));
    index[path.basename(file, '.bcmap')] = [offset, offset + content.length];
    contents.push(content);
    offset += content.length;
  }
  if (contents.length === 0) throw new Error(`No character maps found in ${directory}`);

  // The default quality (11) saves another 15% but takes seconds, on every desktop dev start too.
  const archive = brotliCompressSync(Buffer.concat(contents), {
    params: { [constants.BROTLI_PARAM_QUALITY]: 9 },
  }).toString('base64');

  return `import { brotliDecompressSync } from 'node:zlib';

const index = new Map(Object.entries(${JSON.stringify(index)}));
const archive = '${archive}';
let contents;

export const readCMap = async (name) => {
  const range = index.get(name);
  if (!range) throw new Error('Unknown character map: ' + name);
  contents ??= brotliDecompressSync(Buffer.from(archive, 'base64'));
  return new Uint8Array(contents.subarray(range[0], range[1]));
};
`;
};

/** For Vite and tsdown; esbuild builds call `createInlineCMapModule` from an `onLoad` hook. */
export const inlinePdfCMaps = () => ({
  load(id: string) {
    const modulePath = id.split('?')[0];
    if (!PDF_CMAP_MODULE.test(modulePath)) return null;

    return { code: createInlineCMapModule(modulePath), moduleType: 'js' as const };
  },
  name: 'inline-pdf-cmaps',
});
