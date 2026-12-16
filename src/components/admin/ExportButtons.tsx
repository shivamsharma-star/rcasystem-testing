'use client';

import React from 'react';
import { FileSpreadsheet, FileText, Table } from 'lucide-react';
import {
  exportAsCsv,
  exportAsExcel,
  exportAsPdfTable,
  type ExportDataset,
} from '@/lib/export';

interface ExportButtonsProps {
  buildDataset: () => ExportDataset;
  compact?: boolean;
}

export function ExportButtons({ buildDataset, compact = false }: ExportButtonsProps) {
  const pad = compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-2 text-[11px]';

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => exportAsPdfTable(buildDataset())}
        className={`inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors ${pad}`}
        title="Export formatted table as PDF"
      >
        <FileText className="h-3.5 w-3.5 text-[#9E2A2B]" />
        <span>PDF</span>
      </button>
      <button
        type="button"
        onClick={() => exportAsExcel(buildDataset())}
        className={`inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors ${pad}`}
        title="Export as Excel (.xlsx)"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[#1F6E4A]" />
        <span>Excel</span>
      </button>
      <button
        type="button"
        onClick={() => exportAsCsv(buildDataset())}
        className={`inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors ${pad}`}
        title="Export as CSV"
      >
        <Table className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
        <span>CSV</span>
      </button>
    </div>
  );
}
