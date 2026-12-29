/** Text in a legacy CJK encoding, with the predefined character map that decodes it. */
export const PREDEFINED_CMAP_CASES = [
  { encoding: '90ms-RKSJ-H', hex: '90bf8b818f91', ordering: 'Japan1', text: '請求書' },
  { encoding: 'UniJIS-UTF16-H', hex: '8acb6c4266f8', ordering: 'Japan1', text: '請求書' },
  { encoding: 'GBK-EUC-H', hex: 'b7a2c6b1', ordering: 'GB1', text: '发票' },
  { encoding: 'ETen-B5-H', hex: 'b56fb2bc', ordering: 'CNS1', text: '發票' },
  { encoding: 'KSCms-UHC-H', hex: 'c3bbb1b8bcad', ordering: 'Korea1', text: '청구서' },
];

interface CjkPdfPage {
  encoding: string;
  hex: string;
  ordering: string;
}

/**
 * Builds a PDF whose pages each show `hex` in a font that names the character map `encoding`
 * without embedding it, above the Latin text `Total 12,800`.
 */
export const buildPredefinedCMapPdf = (pages: CjkPdfPage[]): Uint8Array => {
  const objects: string[] = ['<</Type/Catalog/Pages 2 0 R>>', ''];
  const add = (body: string) => `${objects.push(body)} 0 R`;

  const latin = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
  const kids = pages.map(({ encoding, hex, ordering }) => {
    const descriptor = add(
      '<</Type/FontDescriptor/FontName/Test/Flags 4/FontBBox[0 -137 1000 859]/ItalicAngle 0/Ascent 859/Descent -137/CapHeight 700/StemV 80>>',
    );
    const descendant = add(
      `<</Type/Font/Subtype/CIDFontType2/BaseFont/Test/CIDSystemInfo<</Registry(Adobe)/Ordering(${ordering})/Supplement 1>>/FontDescriptor ${descriptor}/DW 1000>>`,
    );
    const cjk = add(
      `<</Type/Font/Subtype/Type0/BaseFont/Test/Encoding/${encoding}/DescendantFonts[${descendant}]>>`,
    );
    const stream = `BT /F1 14 Tf 60 740 Td <${hex}> Tj ET\nBT /F2 14 Tf 60 60 Td (Total 12,800) Tj ET`;
    const contents = add(`<</Length ${stream.length}>>\nstream\n${stream}\nendstream`);

    return add(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${contents}/Resources<</Font<</F1 ${cjk}/F2 ${latin}>>>>>>`,
    );
  });
  objects[1] = `<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`;

  let pdf = '%PDF-1.5\n';
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xref}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${pdf.length}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
};
