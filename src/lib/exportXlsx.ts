import ExcelJS from "exceljs";

export async function downloadXlsx(filename: string, rows: Record<string, unknown>[]): Promise<void> {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Guías");
  sheet.columns = headers.map((h) => ({ header: h, key: h, width: Math.min(40, Math.max(12, h.length + 4)) }));
  sheet.getRow(1).font = { bold: true };
  for (const row of rows) sheet.addRow(row);

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
