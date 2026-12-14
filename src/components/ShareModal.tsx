import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import type {
  FilteredStatementView,
  StatementProfile,
} from '../types/ledger';
import { buildCustomerSummaryText } from '../utils/exporters';
import { formatMoney } from '../utils/sapLedger';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  statementView: FilteredStatementView | null;
  profile: StatementProfile;
  windowLabel: string;
  onDownloadPdf: () => void;
  onDownloadExcel: () => void;
  onDownloadHtml: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  statementView,
  profile,
  windowLabel,
  onDownloadPdf,
  onDownloadExcel,
  onDownloadHtml,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !statementView) return null;

  const summaryText = buildCustomerSummaryText(
    statementView,
    profile,
    windowLabel
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = summaryText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const closingAmt = formatMoney(
    Math.abs(statementView.summary.closingBalance),
    profile.currencyCode
  );
  const statusText =
    statementView.summary.closingBalance > 0
      ? 'Balance Due'
      : statementView.summary.closingBalance < 0
      ? 'Credit Balance'
      : 'Account Settled';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="share-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Share Simplified Customer Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {profile.customerName || 'Customer'} · {statusText}:{' '}
              <span className="font-mono font-medium text-slate-800">
                {closingAmt}
              </span>{' '}
              · {statementView.summary.transactionCount} transactions (
              {windowLabel})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share options"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Primary export formats */}
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  PDF Account Statement (.pdf)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clean A4 financial statement ready to attach to email or
                  WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Interactive Customer Page (.html)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Standalone file customers can open on any phone or desktop to
                  search transactions and print.
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadHtml}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Download HTML
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Excel Workbook (.xlsx)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Includes both the Simplified Statement and Detailed Cleaned
                  SAP Ledger sheets.
                </p>
              </div>
              <button
                type="button"
                onClick={onDownloadExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Download Excel
              </button>
            </div>
          </div>

          {/* Copyable plain-text summary */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="summary-preview"
                className="text-xs font-semibold text-slate-800"
              >
                Quick Message Summary (Email / WhatsApp)
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy summary</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              id="summary-preview"
              readOnly
              rows={7}
              value={summaryText}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
