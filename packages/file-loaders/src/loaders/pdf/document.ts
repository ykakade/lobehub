import type { PDFDocumentProxy } from 'pdfjs-dist';
import type * as Pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';

import { readCMap } from './cMapData';
import { installDomMatrixPolyfill } from './domMatrix';

type PdfjsModule = typeof Pdfjs;

let pdfjsPromise: Promise<PdfjsModule> | null = null;

/**
 * pdfjs-dist reads `globalThis.DOMMatrix` while its own module body evaluates, so
 * the polyfill has to land first. A static import would hoist above any setup
 * statement, hence the deferred import.
 */
export const loadPdfjs = (): Promise<PdfjsModule> => {
  pdfjsPromise ??= (async () => {
    installDomMatrixPolyfill();

    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    // @ts-ignore
    await import('pdfjs-dist/legacy/build/pdf.worker.mjs');

    return pdfjs;
  })();

  return pdfjsPromise;
};

/**
 * A PDF may name a predefined character map (`90ms-RKSJ-H`, `GBK-EUC-H`, ...) instead of embedding
 * it. pdf.js asks this factory for those maps; without them it drops the text they encode and only
 * logs a warning.
 */
class CMapReaderFactory {
  async fetch({ name }: { name: string }) {
    return { cMapData: await readCMap(name), isCompressed: true };
  }
}

/** Opens a PDF for text extraction. pdf.js may take ownership of `data`. */
export const openPdf = async (data: Uint8Array): Promise<PDFDocumentProxy> => {
  const { getDocument } = await loadPdfjs();

  return getDocument({ CMapReaderFactory, data, useSystemFonts: true }).promise;
};

/** Text of one page (1-based). An item on another baseline than the previous one starts a line. */
export const readPdfPageText = async (
  pdf: PDFDocumentProxy,
  pageNumber: number,
): Promise<string> => {
  const page = await pdf.getPage(pageNumber);
  const { items } = await page.getTextContent();

  let lastY: number | undefined;
  let text = '';
  for (const item of items) {
    if (!('str' in item)) continue;

    const y = item.transform[5];
    text += lastY === y || !lastY ? item.str : `\n${item.str}`;
    lastY = y;
  }
  page.cleanup();

  return text.replaceAll('\0', '');
};
