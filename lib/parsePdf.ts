// Load the Node build with its matching worker only for PDF requests.
export async function parsePdf(buffer: ArrayBuffer) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(buffer), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    let text = '';
    for (let number = 1; number <= pdf.numPages && text.length < 80000; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const words = content.items.map(item => 'str' in item ? item.str : '');
      text += words.join(' ').replaceAll('\0', '').replace(/\s+/g, ' ').trim() + '\n';
      page.cleanup();
    }
    return text.slice(0, 80000).trim().toWellFormed();
  } finally {
    await task.destroy();
  }
}
