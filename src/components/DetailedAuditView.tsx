import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Search } from 'lucide-react';
import type { ProcessedLedger } from '../types/ledger';
import { formatCellValue } from '../utils/sapLedger';

interface DetailedAuditViewProps {
  ledger: ProcessedLedger | null;
  onDownloadExcel: () => void;
}

export const DetailedAuditView: React.FC<DetailedAuditViewProps> = ({
  ledger,
  onDownloadExcel,
}) => {
  const [query, setQuery] = useState('');
  const [onlyReview, setOnlyReview] = useState(false);

  const columns = useMemo(() => {
    if (!ledger || ledger.cleanedAuditRows.length === 0) return [];
    return Object.keys(ledger.cleanedAuditRows[0]);
  }, [ledger]);

  const filteredRows = useMemo(() => {
    if (!ledger) return [];
    const q = query.trim().toLowerCase();
    return ledger.cleanedAuditRows.filter((row) => {
      if (onlyReview) {
        const cls = String(row['Customer-facing Classification'] ?? '').trim();
        if (cls !== '') return false;
      }
      if (!q) return true;
      return Object.values(row).some((val) =>
        String(val ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [ledger, query, onlyReview]);

  if (!ledger) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-8 py-14 text-center">
        <p className="text-sm text-slate-600">
          Upload an SAP workbook or load the sample ledger to inspect the full
          cleaned SAP columns.
        </p>
      </div>
    );
  }

  const displayRows = filteredRows.slice(0, 200);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Detailed SAP Audit Table
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {filteredRows.length.toLocaleString()} cleaned rows ·{' '}
            {columns.length} columns selected for Excel export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter any column..."
              className="h-9 w-52 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {ledger.needsReviewCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyReview((v) => !v)}
              className={`h-9 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                onlyReview
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Needs review ({ledger.needsReviewCount})
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadExcel}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Download Excel (.xlsx)
          </button>
        </div>
      </div>

      {displayRows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-slate-500">
          No cleaned rows match your current filter.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0 z-10">
                {columns.map((col) => (
                  <th key={col} className="py-3 px-3.5">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {columns.map((col) => {
                    const val = row[col];
                    const isClassCol = col === 'Customer-facing Classification';
                    const isNum = typeof val === 'number';
                    return (
                      <td
                        key={col}
                        className={`py-2.5 px-3.5 ${
                          isNum
                            ? 'font-mono tabular-nums text-right text-slate-900'
                            : 'text-slate-700'
                        } ${
                          isClassCol
                            ? val
                              ? 'font-semibold text-blue-800'
                              : 'font-medium text-amber-700'
                            : ''
                        }`}
                      >
                        {isClassCol && !val
                          ? 'Needs review'
                          : formatCellValue(val)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {filteredRows.length > 200 && (
            <div className="px-4 py-3 text-xs text-slate-500 border-t border-slate-200 bg-slate-50">
              Showing first 200 of {filteredRows.length.toLocaleString()} rows.
              All rows are included in the downloaded Excel file.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
