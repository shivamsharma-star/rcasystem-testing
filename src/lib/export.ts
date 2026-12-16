'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ExportDataset {
  filenameBase: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
}

function normalizeCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

export function exportAsCsv({ filenameBase, headers, rows }: ExportDataset): void {
  const allRows = [headers, ...rows];
  const csv = allRows
    .map((r) => r.map((cell) => `"${normalizeCell(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenameBase}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAsExcel({ filenameBase, title, headers, rows }: ExportDataset): void {
  const sheetRows = [headers, ...rows.map((r) => r.map((c) => normalizeCell(c)))];
  const ws = XLSX.utils.aoa_to_sheet(sheetRows);

  // Auto-size columns cleanly based on header & cell length
  ws['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      h.length,
      ...rows.map((r) => normalizeCell(r[colIdx]).length)
    );
    return { wch: Math.min(46, Math.max(12, maxLen + 3)) };
  });

  const wb = XLSX.utils.book_new();
  const safeSheetName = title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Data';
  XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  XLSX.writeFile(wb, `${filenameBase}.xlsx`);
}

export function exportAsPdfTable({ filenameBase, title, subtitle, headers, rows }: ExportDataset): void {
  const landscape = headers.length > 6;
  const doc = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFontSize(16);
  doc.setTextColor(17, 17, 17);
  doc.text('Richa Chandrawanshi Arts — Studio Report', 36, 40);

  doc.setFontSize(12);
  doc.setTextColor(132, 104, 31);
  doc.text(title, 36, 60);

  doc.setFontSize(9);
  doc.setTextColor(95, 90, 82);
  const metaLine = [
    subtitle || '',
    `Exported: ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
    `Total Rows: ${rows.length}`,
  ]
    .filter(Boolean)
    .join('  •  ');
  doc.text(metaLine, 36, 76);

  autoTable(doc, {
    startY: 90,
    head: [headers],
    body: rows.map((r) => r.map((c) => normalizeCell(c))),
    theme: 'grid',
    styles: {
      fontSize: landscape ? 8 : 8.5,
      cellPadding: 5,
      textColor: [25, 25, 23],
      lineColor: [222, 217, 208],
      lineWidth: 0.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [223, 192, 114],
      fontStyle: 'bold',
      fontSize: landscape ? 8 : 8.5,
    },
    alternateRowStyles: {
      fillColor: [250, 248, 244],
    },
    margin: { left: 36, right: 36, top: 36, bottom: 40 },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(120, 115, 106);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - 36,
        doc.internal.pageSize.getHeight() - 20,
        { align: 'right' }
      );
    },
  });

  doc.save(`${filenameBase}.pdf`);
}
