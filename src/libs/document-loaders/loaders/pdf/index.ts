import { splitPdf } from '../../splitter';
import { type DocumentChunk } from '../../types';
import { loaderConfig } from '../config';

/**
 * Fonts often map a CJK glyph to its radical code point, which looks the same but is another
 * character (`⽂` U+2F42 for `文` U+6587), so a search for the word would miss the chunk.
 */
const normalizeRadicals = (text: string) =>
  text.replaceAll(/[\u2E80-\u2FD5]/g, (radical) => radical.normalize('NFKC'));

export const PdfLoader = async (fileBlob: Blob): Promise<DocumentChunk[]> => {
  const { openPdf, readPdfPageText } =
    await import('@lobechat/file-loaders/src/loaders/pdf/document');

  const pdf = await openPdf(new Uint8Array(await fileBlob.arrayBuffer()));

  let text = '';
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      // One damaged page does not keep the rest of the document out of the knowledge base.
      const pageText = await readPdfPageText(pdf, pageNumber).catch((error: Error) => {
        console.warn(`[PdfLoader] skipped page ${pageNumber}: ${error.message}`);
        return '';
      });
      text += `\n\n${pageText}`;
    }
  } finally {
    await pdf.destroy();
  }

  return splitPdf(normalizeRadicals(text), loaderConfig);
};
