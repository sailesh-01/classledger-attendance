import ExcelJS from 'exceljs';
import { type FeeRegisterYearPage, toFeeRegister2DArray } from './feeRegister';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};

const PAID_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFDCFCE7' },
};

const UNPAID_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEE2E2' },
};

const INACTIVE_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE5E7EB' },
};

const FUTURE_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};

/**
 * Generates an Excel (.xlsx) workbook Blob from FeeRegisterYearPage[] with A4 landscape setup.
 */
export async function buildFeeRegisterExcelBlob(pages: FeeRegisterYearPage[]): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();

  for (const page of pages) {
    const sheet = workbook.addWorksheet(page.sheetName.slice(0, 31), {
      views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        horizontalCentered: true,
        margins: {
          left: 0.25,
          right: 0.25,
          top: 0.3,
          bottom: 0.3,
          header: 0.15,
          footer: 0.15,
        },
        printTitlesRow: '1:4',
      },
    });

    const grid = toFeeRegister2DArray(page);
    const totalCols = 18;
    for (const rowValues of grid) {
      sheet.addRow(rowValues);
    }

    // Title row (row 1)
    sheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet.getCell(1, 1);
    titleCell.font = { bold: true, size: 13 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Meta row (row 2)
    sheet.mergeCells(2, 1, 2, 6);
    sheet.mergeCells(2, 7, 2, 13);
    sheet.mergeCells(2, 14, 2, totalCols);

    sheet.getCell(2, 1).value = `Class: ${page.classLabel}`;
    sheet.getCell(2, 1).alignment = { horizontal: 'left', vertical: 'middle' };
    sheet.getCell(2, 1).font = { bold: true, size: 10 };

    sheet.getCell(2, 7).value = `Year: ${page.year}`;
    sheet.getCell(2, 7).alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getCell(2, 7).font = { bold: true, size: 10 };

    sheet.getCell(2, 14).value = `Printed on: ${page.printedOn}`;
    sheet.getCell(2, 14).alignment = { horizontal: 'right', vertical: 'middle' };
    sheet.getCell(2, 14).font = { bold: true, size: 10 };

    // Two-row header merges
    sheet.mergeCells(3, 1, 4, 1); // S.No
    sheet.mergeCells(3, 2, 4, 2); // Name
    sheet.mergeCells(3, 3, 4, 3); // Class
    sheet.mergeCells(3, 4, 4, 4); // Monthly Fee
    sheet.mergeCells(3, 5, 3, 16); // Months
    sheet.mergeCells(3, 17, 4, 17); // Total Paid
    sheet.mergeCells(3, 18, 4, 18); // Total Due

    const pendingRowIdx = grid.length - 2;
    const noteRowIdx = grid.length - 1;
    const signatureRowIdx = grid.length;

    for (let r = 3; r <= pendingRowIdx; r += 1) {
      const row = sheet.getRow(r);
      const isHeader = r === 3 || r === 4;
      const isTotalRow = r >= grid.length - 3;
      const studentRow = !isHeader && !isTotalRow ? page.rows[r - 5] : undefined;
      let hasWrappedNote = false;

      for (let c = 1; c <= totalCols; c += 1) {
        const cell = row.getCell(c);
        cell.border = THIN_BORDER;

        if (isHeader) {
          cell.font = { bold: true, size: 9 };
          cell.fill = HEADER_FILL;
          cell.alignment = {
            horizontal: c === 2 || c === 3 ? 'left' : 'center',
            vertical: 'middle',
          };
        } else if (isTotalRow) {
          cell.font = { bold: true, size: 9 };
          cell.alignment = {
            horizontal: c === 2 ? 'left' : 'center',
            vertical: 'middle',
          };
        } else {
          cell.font = { size: 9 };
          cell.alignment = {
            horizontal: c === 2 || c === 3 ? 'left' : 'center',
            vertical: 'middle',
          };
        }

        if (!isHeader && !isTotalRow && c >= 5 && c <= 16 && studentRow) {
          const mCell = studentRow.months[c - 5];
          if (mCell.status === 'paid') {
            cell.fill = PAID_FILL;
            cell.font = { bold: true, size: 9, color: { argb: 'FF166534' } };
            if (mCell.differsFromBase) {
              cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
              hasWrappedNote = true;
            }
          } else if (mCell.status === 'unpaid') {
            cell.fill = UNPAID_FILL;
            cell.font = { bold: true, size: 9, color: { argb: 'FF991B1B' } };
          } else if (mCell.status === 'inactive') {
            cell.fill = INACTIVE_FILL;
            cell.font = { size: 9, color: { argb: 'FF4B5563' } };
          } else {
            cell.fill = FUTURE_FILL;
          }
        }
      }

      if (hasWrappedNote) {
        row.height = 26;
      }
    }

    // Footer note and signature rows
    sheet.mergeCells(noteRowIdx, 1, noteRowIdx, totalCols);
    sheet.getCell(noteRowIdx, 1).font = { italic: true, size: 9 };
    sheet.getCell(noteRowIdx, 1).alignment = { horizontal: 'left', vertical: 'middle' };

    sheet.mergeCells(signatureRowIdx, 1, signatureRowIdx, totalCols);
    sheet.getCell(signatureRowIdx, 1).font = { bold: true, size: 10 };
    sheet.getCell(signatureRowIdx, 1).alignment = { horizontal: 'left', vertical: 'middle' };
    sheet.getRow(signatureRowIdx).height = 24;

    // Column widths
    sheet.getColumn(1).width = 6;
    const maxNameLen = Math.max(18, ...page.rows.map((r) => r.studentName.length + 3));
    sheet.getColumn(2).width = Math.min(34, maxNameLen);
    const maxClassLen = Math.max(10, ...page.rows.map((r) => r.className.length + 3));
    sheet.getColumn(3).width = Math.min(20, maxClassLen);
    sheet.getColumn(4).width = 12;

    for (let c = 5; c <= 16; c += 1) {
      sheet.getColumn(c).width = 9;
    }

    sheet.getColumn(17).width = 12;
    sheet.getColumn(18).width = 12;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a UTF-8 with BOM CSV Blob from FeeRegisterYearPage[] (one block per year).
 */
export function buildFeeRegisterCsvBlob(pages: FeeRegisterYearPage[]): Blob {
  const blocks: string[] = [];

  for (const page of pages) {
    const grid = toFeeRegister2DArray(page);
    const lines = grid.map((row) =>
      row.map((cell) => escapeCsvCell(String(cell).replace(/\n/g, ' '))).join(','),
    );
    blocks.push(lines.join('\r\n'));
  }

  const csv = `\uFEFF${blocks.join('\r\n\r\n')}\r\n`;
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}
