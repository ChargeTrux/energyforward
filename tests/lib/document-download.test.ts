import { describe, expect, test } from "bun:test";
import { documentDownloadFilename, documentsToPreload, isDownloadDocument, isPdf, isSpreadsheet, pdfFilename, spreadsheetFilename } from "../../src/lib/document-download";

describe("Excel download selection", () => {
  test("Excel files download regardless of MIME metadata", () => {
    for (const name of ["Model.xlsx", "Model.xls", "Model.xlsm", "Model.XLSX"]) {
      expect(isSpreadsheet({ name, mimeType: "application/octet-stream" })).toBe(true);
    }
    expect(isSpreadsheet({ name: "Model", mimeType: "application/vnd.google-apps.spreadsheet" })).toBe(true);
  });
  test("PDFs and other documents stay in the viewer", () => {
    expect(isSpreadsheet({ name: "Overview.pdf", mimeType: "application/pdf" })).toBe(false);
    expect(isSpreadsheet({ name: "Overview.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe(false);
  });
  test("downloads retain Excel extensions and give exported sheets an Excel filename", () => {
    expect(spreadsheetFilename("Model.xlsm")).toBe("Model.xlsm");
    expect(spreadsheetFilename("Financial model")).toBe("Financial model.xlsx");
  });
  test("small Excel files prepare before PDFs, while oversized files wait for the click", () => {
    const files = [
      { id: "pdf", name: "Overview.pdf", mimeType: "application/pdf", size: "1000" },
      { id: "large", name: "Large.xlsx", mimeType: "application/vnd.ms-excel", size: String(9 * 1048576) },
      { id: "sheet", name: "Model.xlsx", mimeType: "application/vnd.ms-excel", size: "1000" },
    ];
    expect(documentsToPreload(files).map((f) => f.id)).toEqual(["sheet", "pdf"]);
    expect(documentsToPreload(files, { spreadsheetsOnly: true }).map((f) => f.id)).toEqual(["sheet"]);
  });
});
describe("PDF download button", () => {
  test("only PDFs offer a download from the viewer", () => {
    expect(isPdf({ name: "Overview.pdf", mimeType: "application/octet-stream" })).toBe(true);
    expect(isPdf({ name: "Investor memo", mimeType: "application/pdf" })).toBe(true);
    expect(isPdf({ name: "Site photo.png", mimeType: "image/png" })).toBe(false);
    expect(isPdf({ name: "Tour.html", mimeType: "text/html" })).toBe(false);
  });
  test("downloaded PDFs keep or gain a .pdf name", () => {
    expect(pdfFilename("Overview.PDF")).toBe("Overview.PDF");
    expect(pdfFilename("Investor memo")).toBe("Investor memo.pdf");
  });
});

describe("Excel and Word download confirmations", () => {
  test("Excel and Word files download rather than opening a blank viewer", () => {
    for (const name of ["Model.xlsx", "Memo.doc", "Memo.DOCX"]) {
      expect(isDownloadDocument({ name, mimeType: "application/octet-stream" })).toBe(true);
    }
    expect(isDownloadDocument({ name: "Memo", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe(true);
    expect(isDownloadDocument({ name: "Model", mimeType: "application/vnd.google-apps.spreadsheet" })).toBe(true);
  });
  test("PDFs and other viewable materials do not auto-download", () => {
    for (const file of [
      { name: "Overview.pdf", mimeType: "application/pdf" },
      { name: "Memo", mimeType: "application/pdf" },
      { name: "Tour.html", mimeType: "text/html" },
      { name: "Photo.png", mimeType: "image/png" },
    ]) expect(isDownloadDocument(file)).toBe(false);
  });
  test("download names retain extensions and label extensionless Word files", () => {
    expect(documentDownloadFilename({ name: "Memo.doc", mimeType: "application/msword" })).toBe("Memo.doc");
    expect(documentDownloadFilename({ name: "Memo", mimeType: "application/msword" })).toBe("Memo.doc");
    expect(documentDownloadFilename({ name: "Memo", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe("Memo.docx");
    expect(documentDownloadFilename({ name: "Model", mimeType: "application/vnd.google-apps.spreadsheet" })).toBe("Model.xlsx");
  });
});
