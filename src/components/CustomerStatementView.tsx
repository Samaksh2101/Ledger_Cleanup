import React from 'react';
import {
  ArrowDownUp,
  Download,
  FileSpreadsheet,
  Search,
  Share2,
  Upload,
} from 'lucide-react';
import type {
  FilteredStatementView,
  ProcessedLedger,
  SortDirection,
  StatementProfile,
  TimeWindowFilter,
  TypeCategoryFilter,
} from '../types/ledger';
import { formatMoney } from '../utils/sapLedger';

interface CustomerStatementViewProps {
  ledger: ProcessedLedger | null;
  statementView: FilteredStatementView | null;
  profile: StatementProfile;
  timeWindow: TimeWindowFilter;
  typeFilter: TypeCategoryFilter;
  searchQuery: string;
  sortDirection: SortDirection;
  onTimeWindowChange: (w: TimeWindowFilter) => void;
  onTypeFilterChange: (t: TypeCategoryFilter) => void;
  onSearchChange: (q: string) => void;
  onSortToggle: () => void;
  onDownloadPdf: () => void;
  onDownloadExcel: () => void;
  onOpenShare: () => void;
  onLoadSample: () => void;
  onTriggerUpload: () => void;
}

const WINDOW_TABS: { id: TimeWindowFilter; label: string }[] = [
  { id: 'all', label: 'All Entries' },
  { id: '90d', label: 'Last 90 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'recent25', label: 'Recent 25' },
  { id: 'recent10', label: 'Recent 10' },
];

const TYPE_TABS: { id: TypeCategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'charges', label: 'Charges' },
  { id: 'payments', label: 'Payments & Credits' },
];

export const CustomerStatementView: React.FC<CustomerStatementViewProps> = ({
  ledger,
  statementView,
  profile,
  timeWindow,
  typeFilter,
  searchQuery,
  sortDirection,
  onTimeWindowChange,
  onTypeFilterChange,
  onSearchChange,
  onSortToggle,
  onDownloadPdf,
  onDownloadExcel,
  onOpenShare,
  onLoadSample,
  onTriggerUpload,
}) => {
  if (!ledger || !statementView) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-8 py-16 text-center">
        <div className="max-w-lg mx-auto">
          <p className="text-xs font-medium text-slate-500 mb-2">
            Local Browser Processing · No Server Upload
          </p>
          <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Turn SAP exports into clear customer statements
          </h2>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Upload your SAP Excel ledger to strip internal matching rows,
            translate journal codes into plain language, calculate running
            balances, and download a clean PDF statement to share with
            customers.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              Upload SAP Excel File
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Try Sample SAP Ledger
            </button>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-left">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                01. Automatic SAP cleanup
              </p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Removes internal MATCHING RULES entries and classifies RB, ZR,
                RV, DG, DZ, SA, UE, and AB codes.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">
                02. Clear balances &amp; history
              </p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Computes exact running balances and brought-forward totals when
                focusing on recent transactions.
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900">
                03. Ready to share
              </p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Download as an A4 PDF statement, dual-sheet Excel workbook,
                interactive HTML page, or copyable summary.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { summary, transactions, hiddenPriorCount } = statementView;
  const crcy = profile.currencyCode;
  const fmt = (n: number) => formatMoney(n, crcy);

  const balanceState =
    summary.closingBalance > 0
      ? {
          label: 'Balance Due',
          textColor: 'text-red-700',
          amountText: fmt(summary.closingBalance),
        }
      : summary.closingBalance < 0
      ? {
          label: 'Credit Balance',
          textColor: 'text-emerald-700',
          amountText: fmt(Math.abs(summary.closingBalance)),
        }
      : {
          label: 'Account Settled',
          textColor: 'text-slate-700',
          amountText: fmt(0),
        };

  return (
    <div className="space-y-5">
      {/* Compact Processing Summary Strip (single-elevation hairline-divided bar) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Original SAP rows</p>
          <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {ledger.originalCount.toLocaleString()}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Customer rows</p>
          <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {ledger.keptCount.toLocaleString()}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Rows excluded</p>
          <p className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-700">
            {ledger.removedCount.toLocaleString()}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Needs review</p>
          <p
            className={`mt-1 text-lg font-semibold font-mono tabular-nums ${
              ledger.needsReviewCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {ledger.needsReviewCount.toLocaleString()}
            {ledger.needsReviewCount > 0 && (
              <span className="ml-1.5 font-sans text-xs font-medium text-amber-700">
                unclassified
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Filter & Export Controls Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented Time Window Filter */}
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Transaction timeframe"
          >
            {WINDOW_TABS.map((tab) => {
              const active = timeWindow === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTimeWindowChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick Export / Share Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              Share
            </button>
            <button
              type="button"
              onClick={onDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>

        {/* Second row: Search + Category Filter + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search reference, invoice, or description..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {TYPE_TABS.map((t) => {
                const active = typeFilter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onTypeFilterChange(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onSortToggle}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowDownUp className="w-3.5 h-3.5 text-slate-500" />
              {sortDirection === 'newest' ? 'Newest first' : 'Oldest first'}
            </button>
          </div>
        </div>
      </div>

      {/* THE SIMPLIFIED CUSTOMER STATEMENT DOCUMENT */}
      <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Executive Header Band */}
        <div className="bg-slate-900 text-white px-6 sm:px-8 py-6 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs text-slate-300 font-medium tracking-wide">
              Customer Account Statement
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-white">
              {profile.customerName.trim() || 'Valued Customer'}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>{profile.companyName.trim() || 'Accounts Receivable'}</span>
              {profile.customerAccount.trim() && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    Account {profile.customerAccount.trim()}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Currency: {profile.currencyCode}</span>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs text-slate-300 space-y-1">
            <p>
              Statement Date:{' '}
              <span className="text-white font-medium">
                {profile.statementDate}
              </span>
            </p>
            <p>
              Period:{' '}
              <span className="text-white font-medium">
                {summary.periodStartLabel} to {summary.periodEndLabel}
              </span>
            </p>
          </div>
        </div>

        {/* Balance Summary Band */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
          <div className="px-6 py-5">
            <p className={`text-xs font-semibold ${balanceState.textColor}`}>
              {balanceState.label}
            </p>
            <p
              className={`mt-1.5 text-2xl font-semibold font-mono tabular-nums tracking-tight ${balanceState.textColor}`}
            >
              {balanceState.amountText}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Closing account balance
            </p>
          </div>

          <div className="px-6 py-5">
            <p className="text-xs font-medium text-slate-600">
              Total Billed (Charges)
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {fmt(summary.totalCharges)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Invoices &amp; debit entries
            </p>
          </div>

          <div className="px-6 py-5">
            <p className="text-xs font-medium text-slate-600">
              Payments &amp; Credits
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-emerald-700">
              {fmt(summary.totalCredits)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Remittances &amp; credit notes
            </p>
          </div>

          <div className="px-6 py-5">
            {summary.hasOpeningBalance ? (
              <>
                <p className="text-xs font-medium text-slate-600">
                  Brought Forward
                </p>
                <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {fmt(summary.openingBalance)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  From {hiddenPriorCount} prior{' '}
                  {hiddenPriorCount === 1 ? 'entry' : 'entries'}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-slate-600">
                  Transactions Shown
                </p>
                <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {summary.transactionCount.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Of {ledger.keptCount.toLocaleString()} customer entries
                </p>
              </>
            )}
          </div>
        </div>

        {/* Simplified Transactions Table */}
        <div className="overflow-x-auto">
          {transactions.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No transactions match the selected timeframe or search filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-6 pr-3 whitespace-nowrap">Date</th>
                  <th className="py-3 px-3 whitespace-nowrap">Reference</th>
                  <th className="py-3 px-3">Activity</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    Charge
                  </th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    Payment / Credit
                  </th>
                  <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">
                    Running Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {/* Brought forward row at top if sorted oldest first */}
                {summary.hasOpeningBalance && sortDirection === 'oldest' && (
                  <tr className="bg-slate-50/70 text-slate-600">
                    <td className="py-3 pl-6 pr-3 text-xs whitespace-nowrap">
                      Prior
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      Brought Forward
                    </td>
                    <td className="py-3 px-3 text-xs">
                      Opening balance from {hiddenPriorCount} earlier{' '}
                      {hiddenPriorCount === 1 ? 'transaction' : 'transactions'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-400">
                      —
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-400">
                      —
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {fmt(summary.openingBalance)}
                    </td>
                  </tr>
                )}

                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/80 transition-colors duration-100"
                  >
                    <td className="py-3 pl-6 pr-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {tx.dateLabel}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {tx.reference}
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            tx.needsReview
                              ? 'text-amber-700'
                              : tx.credit > 0
                              ? 'text-emerald-800'
                              : 'text-slate-900'
                          }`}
                        >
                          {tx.classification ||
                            (tx.needsReview
                              ? `Unclassified (${tx.journalType || 'Blank'}) · Needs review`
                              : tx.journalType || 'Transaction')}
                        </span>
                      </div>
                      {tx.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {tx.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                      {tx.charge > 0 ? fmt(tx.charge) : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-emerald-700 font-medium whitespace-nowrap">
                      {tx.credit > 0 ? fmt(tx.credit) : '—'}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {fmt(tx.runningBalance)}
                    </td>
                  </tr>
                ))}

                {/* Brought forward row at bottom if sorted newest first */}
                {summary.hasOpeningBalance && sortDirection === 'newest' && (
                  <tr className="bg-slate-50/70 text-slate-600">
                    <td className="py-3 pl-6 pr-3 text-xs whitespace-nowrap">
                      Prior
                    </td>
                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                      Brought Forward
                    </td>
                    <td className="py-3 px-3 text-xs">
                      Opening balance from {hiddenPriorCount} earlier{' '}
                      {hiddenPriorCount === 1 ? 'transaction' : 'transactions'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-400">
                      —
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-400">
                      —
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {fmt(summary.openingBalance)}
                    </td>
                  </tr>
                )}
              </tbody>

              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                  <td colSpan={3} className="py-3.5 pl-6 pr-3">
                    Period Totals · {balanceState.label}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {fmt(summary.totalCharges)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                    {fmt(summary.totalCredits)}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums whitespace-nowrap">
                    {fmt(summary.closingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {/* Statement Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-slate-200 bg-slate-50/40 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            {profile.footerNote.trim() ||
              'Please review this statement and contact our accounts team with any discrepancies.'}
          </p>
          <p className="whitespace-nowrap">
            {summary.transactionCount} transactions listed
          </p>
        </div>
      </article>
    </div>
  );
};
