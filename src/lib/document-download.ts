export function isSpreadsheet(file: { name: string; mimeType: string }) {
  return /spreadsheet|ms-excel|text\/csv/i.test(file.mimeType) || /\.(xlsx|xlsm|xls|csv)$/i.test(file.name);
}

export function spreadsheetFilename(name: string) {
  return /\.(xlsx|xlsm|xls|csv)$/i.test(name) ? name : `${name}.xlsx`;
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

export async function deliverSpreadsheet(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; }
    catch (error) { if ((error as DOMException).name === "AbortError") return; }
  }
  downloadBlob(blob, filename);
}