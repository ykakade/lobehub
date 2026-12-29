import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

/**
 * Reads one of the predefined CJK character maps that pdfjs-dist ships as `cmaps/*.bcmap`.
 *
 * This version needs `node_modules`, so it only serves unbundled code (tests, scripts). Every
 * bundle that contains the PDF loader has to run without `node_modules`: its build replaces this
 * module with one that carries the maps inline, see `plugins/vite/inlinePdfCMaps.ts`.
 */
export const readCMap = async (name: string): Promise<Uint8Array> => {
  const packageJson = createRequire(import.meta.url).resolve('pdfjs-dist/package.json');

  return new Uint8Array(
    await readFile(path.join(path.dirname(packageJson), 'cmaps', `${name}.bcmap`)),
  );
};
