import { describe, expect, test } from "bun:test";
import { isSpreadsheet, spreadsheetFilename } from "../../src/lib/document-download";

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
});