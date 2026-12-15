import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download } from 'lucide-react';
import { CustomerStatementView } from './components/CustomerStatementView';
import { DetailedAuditView } from './components/DetailedAuditView';
import { ShareModal } from './components/ShareModal';
import { SidebarControls } from './components/SidebarControls';
import type {
  CleaningOptions,
  ColumnMapping,
  RawRow,
  SortDirection,
  StatementProfile,
  TimeWindowFilter,
  TypeCategoryFilter,
} from './types/ledger';
import {
  downloadExcelWorkbook,
  downloadPdfStatement,
  downloadShareableHtmlStatement,
} from './utils/exporters';
import { buildSampleSapWorkbook } from './utils/sampleData';
import {
  DEFAULT_RULES,
  buildFilteredStatement,
  formatDisplayDate,
  parseWorkbookSheet,
  processLedgerData,
} from './utils/sapLedger';

type ActiveTab = 'statement' | 'audit';

const PREFS_STORAGE_KEY = 'customer_ledger_studio_prefs_v1';

const WINDOW_LABELS: Record<TimeWindowFilter, string> = {
  all: 'All Entries',
  '90d': 'Last 90 Days',
  '30d': 'Last 30 Days',
  recent25: 'Recent 25 Transactions',
  recent10: 'Recent 10 Transactions',
};

function loadSavedCompanyPrefs(): Partial<StatementProfile> {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Partial<StatementProfile>)
      : {};
  } catch {
    return {};
  }
}

export default function App() {
  const savedPrefs = useMemo(() => loadSavedCompanyPrefs(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('statement');
  const [shareOpen, setShareOpen] = useState(false);

  // Workbook state
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);
  const [headers, setHeaders] = useState<string[]>([]);
  const [sourceRows, setSourceRows] = useState<RawRow[]>([]);
  const [parseWarning, setParseWarning] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Column mapping & cleaning options
  const [mapping, setMapping] = useState<ColumnMapping>({
    journalTypeCol: '',
    amountCol: '',
    referenceCol: '',
    dateCol: '',
    descriptionCol: '',
    currencyCol: '',
    customerCol: '',
    accountCol: '',
  });

  const [options, setOptions] = useState<CleaningOptions>({
    excludeMatchingRules: true,
    customExclusionText: '',
    addClassification: true,
    dropBlankJournalType: false,
    selectedColumns: [],
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
  });

  // Statement profile
  const defaultCompanyName = 'Anheuser Busch InBev India Limited';
  const initialCompanyName =
    !savedPrefs.companyName ||
    savedPrefs.companyName === 'Meridian Industrial Supply'
      ? defaultCompanyName
      : savedPrefs.companyName;
  const initialCompanyContact =
    !savedPrefs.companyContact ||
    savedPrefs.companyContact === 'accounts@meridian-supply.com'
      ? ''
      : savedPrefs.companyContact;

  const [profile, setProfile] = useState<StatementProfile>({
    companyName: initialCompanyName,
    companyContact: initialCompanyContact,
    customerName: '',
    customerAccount: '',
    currencyCode: savedPrefs.currencyCode ?? 'INR',
    statementDate: formatDisplayDate(new Date()),
    footerNote:
      savedPrefs.footerNote ??
      'Please review this simplified statement and reach out to our accounts team if you notice any discrepancy.',
  });

  // Statement filter & sort state
  const [timeWindow, setTimeWindow] = useState<TimeWindowFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<SortDirection>('newest');

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const quickUploadRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist sender company preferences locally
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          companyName: profile.companyName,
          companyContact: profile.companyContact,
          currencyCode: profile.currencyCode,
          footerNote: profile.footerNote,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    profile.companyName,
    profile.companyContact,
    profile.currencyCode,
    profile.footerNote,
  ]);

  const applyWorkbookSheet = (
    wb: XLSX.WorkBook,
    sheetIdx: number,
    baseName: string
  ) => {
    const parsed = parseWorkbookSheet(wb, sheetIdx);
    setActiveSheetIndex(sheetIdx);

    if (parsed.headers.length === 0) {
      setHeaders([]);
      setSourceRows([]);
      setParseError(
        parsed.warning ?? 'Could not parse a ledger table from this worksheet.'
      );
      setParseWarning(null);
      return;
    }

    setParseError(null);
    setParseWarning(parsed.warning ?? null);
    setHeaders(parsed.headers);
    setSourceRows(parsed.rows);
    setMapping(parsed.mapping);
    setOptions((prev) => ({
      ...prev,
      selectedColumns: [...parsed.headers],
    }));

    setProfile((prev) => ({
      ...prev,
      customerName:
        parsed.detectedCustomerName ||
        baseName.replace(/[_-]+/g, ' ').trim() ||
        prev.customerName,
      customerAccount: parsed.detectedAccount || prev.customerAccount,
      currencyCode: parsed.detectedCurrency || prev.currencyCode,
    }));
  };

  const handleFileSelected = async (file: File) => {
    try {
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      if (!wb.SheetNames.length) {
        setParseError('This workbook does not contain any worksheets.');
        return;
      }
      setWorkbook(wb);
      setFileName(file.name);
      setFileSize(file.size);
      setSheetNames(wb.SheetNames);
      setTimeWindow('all');
      setTypeFilter('all');
      setSearchQuery('');
      applyWorkbookSheet(wb, 0, baseName);
      showToast(`Loaded ${file.name}`);
    } catch (err) {
      setParseError(
        err instanceof Error
          ? `Could not read workbook: ${err.message}`
          : 'Could not read this Excel file.'
      );
    }
  };

  const handleLoadSample = () => {
    const wb = buildSampleSapWorkbook();
    setWorkbook(wb);
    setFileName('SAP_Customer_Ledger_Sample.xlsx');
    setFileSize(null);
    setSheetNames(wb.SheetNames);
    setTimeWindow('all');
    setTypeFilter('all');
    setSearchQuery('');
    applyWorkbookSheet(wb, 0, 'Apex Precision Components Pvt Ltd');
    showToast('Loaded sample SAP customer ledger');
  };

  const handleSheetChange = (index: number) => {
    if (!workbook) return;
    applyWorkbookSheet(workbook, index, fileName.replace(/\.[^.]+$/, ''));
  };

  const handleResetOptions = () => {
    setOptions({
      excludeMatchingRules: true,
      customExclusionText: '',
      addClassification: true,
      dropBlankJournalType: false,
      selectedColumns: [...headers],
      rules: DEFAULT_RULES.map((r) => ({ ...r })),
    });
    setTimeWindow('all');
    setTypeFilter('all');
    setSearchQuery('');
    showToast('Cleaning options reset to defaults');
  };

  const processedLedger = useMemo(() => {
    if (sourceRows.length === 0 || headers.length === 0) return null;
    return processLedgerData(sourceRows, headers, mapping, options);
  }, [sourceRows, headers, mapping, options]);

  const statementView = useMemo(() => {
    if (!processedLedger) return null;
    return buildFilteredStatement(
      processedLedger.allTransactions,
      timeWindow,
      typeFilter,
      searchQuery,
      sortDirection
    );
  }, [processedLedger, timeWindow, typeFilter, searchQuery, sortDirection]);

  const baseFileSlug = fileName.replace(/\.[^.]+$/, '') || 'Customer_Ledger';
  const windowLabel = WINDOW_LABELS[timeWindow];

  const handleDownloadPdf = async () => {
    if (!statementView) return;
    try {
      await downloadPdfStatement(statementView, profile, baseFileSlug, windowLabel);
      showToast('Downloaded PDF customer statement');
    } catch (err) {
      showToast(
        err instanceof Error
          ? `PDF export failed: ${err.message}`
          : 'Could not generate PDF statement'
      );
    }
  };

  const handleDownloadExcel = () => {
    if (!processedLedger || !statementView) return;
    downloadExcelWorkbook(processedLedger, statementView, profile, baseFileSlug);
    showToast('Downloaded Excel workbook (.xlsx)');
  };

  const handleDownloadHtml = () => {
    if (!statementView) return;
    downloadShareableHtmlStatement(
      statementView,
      profile,
      baseFileSlug,
      windowLabel
    );
    showToast('Downloaded interactive customer statement (.html)');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden quick upload input for empty-state primary button */}
      <input
        ref={quickUploadRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileSelected(f);
          e.target.value = '';
        }}
      />

      {/* Top Navigation Bar — Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('statement')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
          >
            Customer Ledger Studio
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary workspace views"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('statement')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'statement'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Statement
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'audit'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Detailed Audit
            </button>
            <button
              type="button"
              onClick={() => {
                if (statementView) {
                  setShareOpen(true);
                } else {
                  quickUploadRef.current?.click();
                }
              }}
              className="py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Share Options
            </button>
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={!statementView}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>
      </header>

      {/* Mobile workspace view tabs */}
      <div className="no-print md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('statement')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
            activeTab === 'statement'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 bg-slate-100'
          }`}
        >
          Customer Statement
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
            activeTab === 'audit'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 bg-slate-100'
          }`}
        >
          Detailed Audit
        </button>
        {statementView && (
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 bg-slate-100 whitespace-nowrap shrink-0"
          >
            Share Options
          </button>
        )}
      </div>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row items-start gap-6">
          <SidebarControls
            fileName={fileName}
            fileSize={fileSize}
            sheetNames={sheetNames}
            activeSheetIndex={activeSheetIndex}
            headers={headers}
            parseWarning={parseWarning}
            parseError={parseError}
            hasWorkbook={workbook !== null}
            options={options}
            mapping={mapping}
            profile={profile}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            onSheetChange={handleSheetChange}
            onOptionsChange={setOptions}
            onMappingChange={setMapping}
            onProfileChange={setProfile}
            onResetOptions={handleResetOptions}
          />

          <section className="flex-1 min-w-0 w-full">
            {activeTab === 'statement' ? (
              <CustomerStatementView
                ledger={processedLedger}
                statementView={statementView}
                profile={profile}
                timeWindow={timeWindow}
                typeFilter={typeFilter}
                searchQuery={searchQuery}
                sortDirection={sortDirection}
                onTimeWindowChange={setTimeWindow}
                onTypeFilterChange={setTypeFilter}
                onSearchChange={setSearchQuery}
                onSortToggle={() =>
                  setSortDirection((d) => (d === 'newest' ? 'oldest' : 'newest'))
                }
                onDownloadPdf={handleDownloadPdf}
                onDownloadExcel={handleDownloadExcel}
                onOpenShare={() => setShareOpen(true)}
                onLoadSample={handleLoadSample}
                onTriggerUpload={() => quickUploadRef.current?.click()}
              />
            ) : (
              <DetailedAuditView
                ledger={processedLedger}
                onDownloadExcel={handleDownloadExcel}
              />
            )}
          </section>
        </div>
      </main>

      {/* Quiet Privacy Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            Files are processed locally in your browser session. Workbooks are
            never uploaded to a server.
          </p>
          <p>Keep your original SAP export for audit records.</p>
        </div>
      </footer>

      {/* Share & Export Modal */}
      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        statementView={statementView}
        profile={profile}
        windowLabel={windowLabel}
        onDownloadPdf={handleDownloadPdf}
        onDownloadExcel={handleDownloadExcel}
        onDownloadHtml={handleDownloadHtml}
      />

      {/* Quiet Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
