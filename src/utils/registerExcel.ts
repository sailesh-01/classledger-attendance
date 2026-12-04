import ExcelJS from 'exceljs';
import { type RegisterPage, toRegister2DArray } from './registerBuilder';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const GROUP_TOP_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: 'FF374151' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

const GREY_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE5E7EB' },
};

const PRESENT_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFDCFCE7' },
};

const ABSENT_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEE2E2' },
};

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw.replace(/[\\/*?:[\]]/g, '').trim().slice(0, 31) || 'Sheet';
  let candidate = cleaned;
  let counter = 2;
  while (usedNames.has(candidate)) {
    const suffix = ` (${counter})`;
    candidate = cleaned.slice(0, 31 - suffix.length) + suffix;
    counter += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

/**
 * Generates an Excel (.xlsx) workbook Blob from RegisterPage[] with notebook styling
 * and A4 landscape print setup. Supports both per-class and combined-class modes.
 */
export async function buildRegisterExcelBlob(
  pages: RegisterPage[],
  isAllBatches: boolean,
): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  const usedSheetNames = new Set<string>();

  for (const page of pages) {
    const isCombined = Boolean(page.isCombined);
    const rawName =
      isCombined || !isAllBatches ? page.monthLabel : `${page.batchName} - ${page.monthLabel}`;
    const sheetName = sanitizeSheetName(rawName, usedSheetNames);
    const leadingCols = isCombined ? 3 : 2;

    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ state: 'frozen', xSplit: leadingCols, ySplit: 4 }],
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

    const grid = toRegister2DArray(page);
    const totalCols = grid[0].length;
    const dayStartCol = leadingCols + 1;
    const dayEndCol = leadingCols + page.days.length;

    for (const rowValues of grid) {
      sheet.addRow(rowValues);
    }

    // Merge title row (row 1)
    sheet.mergeCells(1, 1, 1, totalCols);
    const titleCell = sheet.getCell(1, 1);
    titleCell.font = { bold: true, size: 13 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Merge meta row (row 2)
    if (isCombined) {
      const splitCol = Math.floor(totalCols / 2);
      sheet.mergeCells(2, 1, 2, splitCol);
      sheet.mergeCells(2, splitCol + 1, 2, totalCols);

      sheet.getCell(2, 1).value = 'Class: All Classes';
      sheet.getCell(2, 1).alignment = { horizontal: 'left', vertical: 'middle' };
      sheet.getCell(2, 1).font = { bold: true, size: 10 };

      sheet.getCell(2, splitCol + 1).value = `Month: ${page.fullMonthLabel}`;
      sheet.getCell(2, splitCol + 1).alignment = { horizontal: 'right', vertical: 'middle' };
      sheet.getCell(2, splitCol + 1).font = { bold: true, size: 10 };
    } else {
      const midStart = Math.max(3, Math.floor(totalCols / 3) + 1);
      const rightStart = Math.max(midStart + 1, Math.floor((totalCols * 2) / 3) + 1);
      sheet.mergeCells(2, 1, 2, midStart - 1);
      sheet.mergeCells(2, midStart, 2, rightStart - 1);
      sheet.mergeCells(2, rightStart, 2, totalCols);

      sheet.getCell(2, 1).value = `Class: ${page.batchName}`;
      sheet.getCell(2, 1).alignment = { horizontal: 'left', vertical: 'middle' };
      sheet.getCell(2, 1).font = { bold: true, size: 10 };

      sheet.getCell(2, midStart).value = `Month: ${page.fullMonthLabel}`;
      sheet.getCell(2, midStart).alignment = { horizontal: 'center', vertical: 'middle' };
      sheet.getCell(2, midStart).font = { bold: true, size: 10 };

      sheet.getCell(2, rightStart).value = `Timing: ${page.batchTiming}`;
      sheet.getCell(2, rightStart).alignment = { horizontal: 'right', vertical: 'middle' };
      sheet.getCell(2, rightStart).font = { bold: true, size: 10 };
    }

    const signatureRowIdx = grid.length;
    const totalAbsentRowIdx = grid.length - 1;
    const totalPresentRowIdx = grid.length - 2;

    for (let r = 3; r <= totalAbsentRowIdx; r += 1) {
      const row = sheet.getRow(r);
      const isHeader = r === 3 || r === 4;
      const isTotalRow = r === totalPresentRowIdx || r === totalAbsentRowIdx;
      const studentIdx = r - 5;
      const studentRow = !isHeader && !isTotalRow ? page.rows[studentIdx] : undefined;
      const prevStudentRow = studentIdx > 0 ? page.rows[studentIdx - 1] : undefined;
      const isNewClassGroup =
        isCombined &&
        studentRow !== undefined &&
        prevStudentRow !== undefined &&
        studentRow.className !== prevStudentRow.className;

      for (let c = 1; c <= totalCols; c += 1) {
        const cell = row.getCell(c);
        cell.border = isNewClassGroup ? GROUP_TOP_BORDER : THIN_BORDER;

        if (isHeader) {
          cell.font = { bold: true, size: 9 };
          cell.fill = HEADER_FILL;
          cell.alignment = {
            horizontal: c === 2 || (isCombined && c === 3) ? 'left' : 'center',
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
            horizontal: c === 2 || (isCombined && c === 3) ? 'left' : 'center',
            vertical: 'middle',
          };
        }

        if (c >= dayStartCol && c <= dayEndCol) {
          const dayIdx = c - dayStartCol;
          const isGrey =
            !isHeader && !isTotalRow && studentRow?.rowGreyFlags
              ? studentRow.rowGreyFlags[dayIdx]
              : page.days[dayIdx]?.isGrey;

          if (isGrey && !isHeader) {
            cell.fill = GREY_FILL;
            if (!isTotalRow && cell.value === 'H') {
              cell.font = { bold: true, size: 9, color: { argb: 'FF374151' } };
            }
          } else if (!isHeader && !isTotalRow) {
            if (cell.value === 'P') {
              cell.fill = PRESENT_FILL;
              cell.font = { bold: true, size: 9, color: { argb: 'FF166534' } };
            } else if (cell.value === 'A') {
              cell.fill = ABSENT_FILL;
              cell.font = { bold: true, size: 9, color: { argb: 'FF991B1B' } };
            }
          }
        }
      }
    }

    // Signature row
    sheet.mergeCells(signatureRowIdx, 1, signatureRowIdx, totalCols);
    const sigCell = sheet.getCell(signatureRowIdx, 1);
    sigCell.font = { bold: true, size: 10 };
    sigCell.alignment = { horizontal: 'left', vertical: 'middle' };
    sheet.getRow(signatureRowIdx).height = 24;

    // Column widths
    sheet.getColumn(1).width = 6;
    const maxNameLength = Math.max(18, ...page.rows.map((r) => r.studentName.length + 3));
    sheet.getColumn(2).width = Math.min(34, maxNameLength);

    if (isCombined) {
      const maxClassLength = Math.max(10, ...page.rows.map((r) => (r.className?.length ?? 0) + 3));
      sheet.getColumn(3).width = Math.min(24, maxClassLength);
    }

    for (let c = dayStartCol; c <= dayEndCol; c += 1) {
      sheet.getColumn(c).width = 3.6;
    }

    sheet.getColumn(dayEndCol + 1).width = 12; // Total Present
    sheet.getColumn(dayEndCol + 2).width = 12; // Total Absent
    sheet.getColumn(dayEndCol + 3).width = 13; // Attendance %
    sheet.getColumn(dayEndCol + 4).width = 14; // Remarks
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
