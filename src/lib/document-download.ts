export function isSpreadsheet(file: { name: string; mimeType: string }) {
  return /spreadsheet|ms-excel|text\/csv/i.test(file.mimeType) || /\.(xlsx|xlsm|xls|csv)$/i.test(file.name);
}

export function spreadsheetFilename(name: string) {
  return /\.(xlsx|xlsm|xls|csv)$/i.test(name) ? name : `${name}.xlsx`;
}

export function isDownloadDocument(file: { name: string; mimeType: string }) {
  return isSpreadsheet(file) || /msword|wordprocessingml/i.test(file.mimeType) || /\.(doc|docx)$/i.test(file.name);
}

export function documentDownloadFilename(file: { name: string; mimeType: string }) {
  if (isSpreadsheet(file)) return spreadsheetFilename(file.name);
  if (/\.(doc|docx)$/i.test(file.name)) return file.name;
  return `${file.name}${/wordprocessingml/i.test(file.mimeType) ? ".docx" : ".doc"}`;
}

/** Only PDFs get the viewer's Download button; other viewed documents stay view-only. */
export function isPdf(file: { name: string; mimeType: string }) {
  return /pdf/i.test(file.mimeType) || /\.pdf$/i.test(file.name);
}

export function pdfFilename(name: string) {
  return /\.pdf$/i.test(name) ? name : `${name}.pdf`;
}

type PreloadDoc = { name: string; mimeType: string; size?: string | number };

/** Small, viewer/download-ready files to prepare ahead; spreadsheets always go before other documents. */
export function documentsToPreload<T extends PreloadDoc>(items: T[], options: { spreadsheetsOnly?: boolean; limit?: number } = {}): T[] {
  return items
    .filter((f) => f.mimeType !== "application/vnd.google-apps.folder")
    .filter((f) => isSpreadsheet(f) || (!options.spreadsheetsOnly && (/pdf|html|google-apps\.(document|presentation)/i.test(f.mimeType) || /\.(pdf|html?)$/i.test(f.name))))
    .filter((f) => !f.size || Number(f.size) <= 8 * 1048576)
    .sort((a, b) => Number(isSpreadsheet(b)) - Number(isSpreadsheet(a)))
    .slice(0, options.limit ?? 20);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
