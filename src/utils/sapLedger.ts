import * as XLSX from 'xlsx';
import type {
  BalanceSummary,
  ClassificationRule,
  CleaningOptions,
  ColumnMapping,
  FilteredStatementView,
  ProcessedLedger,
  RawRow,
  SimplifiedTransaction,
  SortDirection,
  TimeWindowFilter,
  TypeCategoryFilter,
} from '../types/ledger';

export const DEFAULT_RULES: ClassificationRule[] = [
  { id: 'rb-any', code: 'RB', condition: 'Any', label: 'Invoice' },
  { id: 'zr-neg', code: 'ZR', condition: 'Amount < 0', label: 'Payment' },
  { id: 'zr-pos', code: 'ZR', condition: 'Amount > 0', label: 'Payment Reversal' },
  { id: 'dg-any', code: 'DG', condition: 'Any', label: 'Credit Note' },
  { id: 'rv-pos', code: 'RV', condition: 'Amount > 0', label: 'Invoice' },
  { id: 'rv-neg', code: 'RV', condition: 'Amount < 0', label: 'Credit Note' },
  { id: 'dz-any', code: 'DZ', condition: 'Any', label: 'Residual Balance' },
  { id: 'sa-any', code: 'SA', condition: 'Any', label: 'Residual Balance' },
  { id: 'ue-any', code: 'UE', condition: 'Any', label: 'Syspro Balance' },
  { id: 'ab-any', code: 'AB', condition: 'Any', label: 'Invoice Reversal' },
];

export const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
  { code: 'USD', symbol: '$', locale: 'en-US', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', locale: 'de-DE', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
  { code: 'AED', symbol: 'AED ', locale: 'en-AE', label: 'AED' },
  { code: 'ZAR', symbol: 'R', locale: 'en-ZA', label: 'ZAR (R)' },
];

export function norm(v: unknown): string {
  return String(v ?? '').trim().toUpperCase();
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function parseNumericAmount(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? round2(val) : 0;
  }
  if (val === null || val === undefined) return 0;
  let str = String(val).trim();
  if (!str) return 0;

  // Handle SAP trailing minus sign e.g. "1,250.00-" or accounting parens "(1,250.00)"
  let isNegative = false;
  if (str.endsWith('-')) {
    isNegative = true;
    str = str.slice(0, -1).trim();
  } else if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true;
    str = str.slice(1, -1).trim();
  }

  // Strip currency symbols and spaces
  str = str.replace(/[^0-9.,-]/g, '');

  // Handle European format like 1.234,56 vs standard 1,234.56
  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (str.includes(',')) {
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      str = str.replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed)) return 0;
  return round2(isNegative ? -Math.abs(parsed) : parsed);
}

export function parseFlexibleDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val;
  }
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const s = String(val).trim();
  if (!s) return null;

  // DD.MM.YYYY (standard SAP export) or DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    // Prefer DD/MM/YYYY unless second > 12
    const day = second > 12 ? second : first;
    const month = second > 12 ? first - 1 : second - 1;
    const d = new Date(year, month, day);
    if (!Number.isNaN(d.getTime())) return d;
  }

  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDisplayDate(d: Date | null, fallback = '—'): string {
  if (!d) return fallback;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getCurrencyMeta(code: string) {
  return (
    CURRENCY_OPTIONS.find((c) => c.code === code) ?? {
      code,
      symbol: `${code} `,
      locale: 'en-IN',
      label: code,
    }
  );
}

export function formatMoney(
  amount: number,
  currencyCode: string,
  options?: { showSign?: boolean; pdfSafe?: boolean }
): string {
  const meta = getCurrencyMeta(currencyCode);
  const abs = Math.abs(round2(amount));
  const formattedNumber = abs.toLocaleString(meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign =
    amount < 0 ? '-' : options?.showSign && amount > 0 ? '+' : '';

  // jsPDF Helvetica doesn't support the ₹ Unicode glyph cleanly; use "INR " in PDF when INR
  if (options?.pdfSafe && currencyCode === 'INR') {
    return `${sign}INR ${formattedNumber}`;
  }
  return `${sign}${meta.symbol}${formattedNumber}`;
}

export function formatCellValue(v: unknown): string {
  if (v instanceof Date) {
    return formatDisplayDate(v);
  }
  if (typeof v === 'number') {
    return Number.isInteger(v)
      ? v.toLocaleString('en-IN')
      : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return String(v ?? '');
}

export interface ParsedSheetResult {
  headers: string[];
  rows: RawRow[];
  mapping: ColumnMapping;
  detectedExactSap: boolean;
  detectedCustomerName: string;
  detectedAccount: string;
  detectedCurrency: string;
  warning?: string;
}

function findHeaderByCandidates(headers: string[], candidates: string[]): string {
  const normalized = headers.map((h) => ({ raw: h, up: norm(h) }));
  for (const cand of candidates) {
    const exact = normalized.find((h) => h.up === cand);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const partial = normalized.find((h) => h.up.includes(cand));
    if (partial) return partial.raw;
  }
  return '';
}

export function parseWorkbookSheet(
  workbook: XLSX.WorkBook,
  sheetIndex: number
): ParsedSheetResult {
  const sheetName = workbook.SheetNames[sheetIndex];
  const ws = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    raw: true,
  });

  // 1. Try exact SAP header row first (matches user's original tool)
  let headerIndex = matrix.findIndex(
    (row) =>
      row.some((v) => norm(v) === 'JOURNAL ENTRY TYPE') &&
      row.some((v) => norm(v) === 'AMOUNT (COCODE CRCY)')
  );
  const detectedExactSap = headerIndex >= 0;

  // 2. Fallback: look for a plausible ledger header row
  if (headerIndex < 0) {
    headerIndex = matrix.findIndex((row) => {
      const nonEmpty = row.filter((v) => String(v ?? '').trim() !== '');
      if (nonEmpty.length < 3) return false;
      const hasAmount = row.some((v) => {
        const s = norm(v);
        return s.includes('AMOUNT') || s.includes('BALANCE') || s.includes('DEBIT');
      });
      const hasRefOrType = row.some((v) => {
        const s = norm(v);
        return (
          s.includes('TYPE') ||
          s.includes('REFERENCE') ||
          s.includes('DATE') ||
          s.includes('DOCUMENT')
        );
      });
      return hasAmount && hasRefOrType;
    });
  }

  if (headerIndex < 0) {
    return {
      headers: [],
      rows: [],
      mapping: {
        journalTypeCol: '',
        amountCol: '',
        referenceCol: '',
        dateCol: '',
        descriptionCol: '',
        currencyCol: '',
        customerCol: '',
        accountCol: '',
      },
      detectedExactSap: false,
      detectedCustomerName: '',
      detectedAccount: '',
      detectedCurrency: '',
      warning:
        'Could not find the SAP header row. Expected “Journal Entry Type” and “Amount (CoCode Crcy)”.',
    };
  }

  const rawHeaders = matrix[headerIndex];
  const usedNames = new Map<string, number>();
  const headers = rawHeaders.map((v, i) => {
    const base = String(v || `Column ${i + 1}`).trim();
    const count = usedNames.get(base) ?? 0;
    usedNames.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows: RawRow[] = matrix
    .slice(headerIndex + 1)
    .filter((row) =>
      row.some((v) => v !== '' && v !== null && v !== undefined)
    )
    .map((row, idx) => {
      const obj: RawRow = { __rowIndex: idx };
      headers.forEach((h, i) => {
        obj[h] = row[i] ?? '';
      });
      return obj;
    });

  const mapping: ColumnMapping = {
    journalTypeCol: findHeaderByCandidates(headers, [
      'JOURNAL ENTRY TYPE',
      'DOCUMENT TYPE',
      'DOC TYPE',
      'ENTRY TYPE',
      'TYPE',
    ]),
    amountCol: findHeaderByCandidates(headers, [
      'AMOUNT (COCODE CRCY)',
      'AMOUNT IN LOCAL CURRENCY',
      'AMOUNT IN DOC. CURR.',
      'AMOUNT',
      'NET AMOUNT',
    ]),
    referenceCol: findHeaderByCandidates(headers, [
      'REFERENCE',
      'REF DOC NO',
      'DOCUMENT NUMBER',
      'JOURNAL ENTRY',
      'INVOICE NO',
      'ASSIGNMENT',
    ]),
    dateCol: findHeaderByCandidates(headers, [
      'POSTING DATE',
      'DOCUMENT DATE',
      'JOURNAL ENTRY DATE',
      'ENTRY DATE',
      'NET DUE DATE',
      'DATE',
    ]),
    descriptionCol: findHeaderByCandidates(headers, [
      'TEXT',
      'ITEM TEXT',
      'DOCUMENT HEADER TEXT',
      'DESCRIPTION',
      'NARRATION',
      'PARTICULARS',
      'ASSIGNMENT',
    ]),
    currencyCol: findHeaderByCandidates(headers, [
      'COMPANY CODE CURRENCY',
      'COCODE CRCY',
      'DOCUMENT CURRENCY',
      'CURRENCY',
      'CRCY',
    ]),
    customerCol: findHeaderByCandidates(headers, [
      'CUSTOMER NAME',
      'ACCOUNT NAME',
      'CUSTOMER',
      'PARTY NAME',
      'NAME 1',
    ]),
    accountCol: findHeaderByCandidates(headers, [
      'CUSTOMER ACCOUNT',
      'ACCOUNT',
      'CUSTOMER NO',
      'CUSTOMER ID',
      'BP NUMBER',
    ]),
  };

  // Detect metadata values from first few rows
  const firstNonEmpty = (col: string): string => {
    if (!col) return '';
    for (const r of rows.slice(0, 15)) {
      const v = String(r[col] ?? '').trim();
      if (v) return v;
    }
    return '';
  };

  const detectedCustomerName = firstNonEmpty(mapping.customerCol);
  const detectedAccount = firstNonEmpty(mapping.accountCol);
  const rawCrcy = firstNonEmpty(mapping.currencyCol).toUpperCase();
  const detectedCurrency = CURRENCY_OPTIONS.some((c) => c.code === rawCrcy)
    ? rawCrcy
    : '';

  return {
    headers,
    rows,
    mapping,
    detectedExactSap,
    detectedCustomerName,
    detectedAccount,
    detectedCurrency,
    warning: detectedExactSap
      ? undefined
      : 'Exact SAP headers were not found, so columns were auto-mapped. Verify the Column Mapping settings if needed.',
  };
}

export function classifyEntry(
  journalType: string,
  amount: number,
  rules: ClassificationRule[]
): string {
  const type = norm(journalType);
  for (const r of rules) {
    if (type !== norm(r.code)) continue;
    if (
      r.condition === 'Any' ||
      (r.condition === 'Amount < 0' && amount < 0) ||
      (r.condition === 'Amount > 0' && amount > 0)
    ) {
      return r.label.trim();
    }
  }
  return '';
}

export function processLedgerData(
  sourceRows: RawRow[],
  headers: string[],
  mapping: ColumnMapping,
  options: CleaningOptions
): ProcessedLedger {
  const extraPhrases = options.customExclusionText
    .split(/\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map(norm);

  const keptRows: RawRow[] = [];
  let removedCount = 0;

  for (const row of sourceRows) {
    const refVal = mapping.referenceCol ? norm(row[mapping.referenceCol]) : '';
    const descVal = mapping.descriptionCol ? norm(row[mapping.descriptionCol]) : '';
    const combinedRef = `${refVal} ${descVal}`;

    const isMatchingRule =
      options.excludeMatchingRules && refVal.includes('MATCHING RULES');
    const isCustomExcluded = extraPhrases.some(
      (term) => refVal.includes(term) || combinedRef.includes(term)
    );
    const isBlankType =
      options.dropBlankJournalType &&
      (!mapping.journalTypeCol || !norm(row[mapping.journalTypeCol]));

    if (isMatchingRule || isCustomExcluded || isBlankType) {
      removedCount++;
    } else {
      keptRows.push(row);
    }
  }

  const selectedCols =
    options.selectedColumns.length > 0 ? options.selectedColumns : headers;

  // Build simplified transactions
  const unsortTx: SimplifiedTransaction[] = keptRows.map((row, idx) => {
    const journalType = mapping.journalTypeCol
      ? String(row[mapping.journalTypeCol] ?? '').trim()
      : '';
    const rawAmount = mapping.amountCol
      ? parseNumericAmount(row[mapping.amountCol])
      : 0;
    const classification = classifyEntry(journalType, rawAmount, options.rules);
    const date = mapping.dateCol ? parseFlexibleDate(row[mapping.dateCol]) : null;
    const rawDateText = mapping.dateCol
      ? String(row[mapping.dateCol] ?? '').trim()
      : '';
    const reference = mapping.referenceCol
      ? String(row[mapping.referenceCol] ?? '').trim()
      : '';
    const rawDesc =
      mapping.descriptionCol && mapping.descriptionCol !== mapping.referenceCol
        ? String(row[mapping.descriptionCol] ?? '').trim()
        : '';

    const charge = rawAmount > 0 ? rawAmount : 0;
    const credit = rawAmount < 0 ? round2(Math.abs(rawAmount)) : 0;

    return {
      id: `tx-${row.__rowIndex}-${idx}`,
      rowIndex: row.__rowIndex,
      date,
      dateLabel: date ? formatDisplayDate(date) : rawDateText || '—',
      reference: reference || `DOC-${idx + 1}`,
      journalType,
      classification,
      description: rawDesc,
      rawAmount,
      charge,
      credit,
      runningBalance: 0,
      needsReview: options.addClassification && !classification,
      rawRow: row,
    };
  });

  // Sort chronologically (oldest -> newest) for true running balance computation
  const chronological = [...unsortTx].sort((a, b) => {
    if (a.date && b.date) {
      const diff = a.date.getTime() - b.date.getTime();
      if (diff !== 0) return diff;
    } else if (a.date && !b.date) {
      return -1;
    } else if (!a.date && b.date) {
      return 1;
    }
    return a.rowIndex - b.rowIndex;
  });

  let running = 0;
  let totalCharges = 0;
  let totalCredits = 0;
  for (const tx of chronological) {
    running = round2(running + tx.rawAmount);
    tx.runningBalance = running;
    totalCharges = round2(totalCharges + tx.charge);
    totalCredits = round2(totalCredits + tx.credit);
  }

  // Cleaned audit rows (preserving original SAP row order and selected columns)
  const cleanedAuditRows = keptRows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const h of selectedCols) {
      out[h] = row[h];
    }
    if (options.addClassification) {
      const jType = mapping.journalTypeCol
        ? String(row[mapping.journalTypeCol] ?? '')
        : '';
      const amt = mapping.amountCol
        ? parseNumericAmount(row[mapping.amountCol])
        : 0;
      out['Customer-facing Classification'] = classifyEntry(
        jType,
        amt,
        options.rules
      );
    }
    return out;
  });

  const needsReviewCount = chronological.filter((t) => t.needsReview).length;

  const firstDated = chronological.find((t) => t.date)?.date ?? null;
  const lastDated =
    [...chronological].reverse().find((t) => t.date)?.date ?? null;

  const fullSummary: BalanceSummary = {
    openingBalance: 0,
    totalCharges,
    totalCredits,
    netMovement: round2(totalCharges - totalCredits),
    closingBalance: running,
    transactionCount: chronological.length,
    hasOpeningBalance: false,
    periodStartLabel: firstDated ? formatDisplayDate(firstDated) : 'Start',
    periodEndLabel: lastDated ? formatDisplayDate(lastDated) : 'Present',
  };

  return {
    originalCount: sourceRows.length,
    keptCount: keptRows.length,
    removedCount,
    needsReviewCount,
    allTransactions: chronological,
    cleanedAuditRows,
    fullSummary,
  };
}

export function buildFilteredStatement(
  allChronological: SimplifiedTransaction[],
  timeWindow: TimeWindowFilter,
  typeFilter: TypeCategoryFilter,
  searchQuery: string,
  sortDirection: SortDirection
): FilteredStatementView {
  if (allChronological.length === 0) {
    return {
      transactions: [],
      summary: {
        openingBalance: 0,
        totalCharges: 0,
        totalCredits: 0,
        netMovement: 0,
        closingBalance: 0,
        transactionCount: 0,
        hasOpeningBalance: false,
        periodStartLabel: '—',
        periodEndLabel: '—',
      },
      isSubset: false,
      hiddenPriorCount: 0,
    };
  }

  // Step 1: Apply time/recent window to chronological list so Opening Balance is mathematically exact
  let windowed = allChronological;
  let priorTransactions: SimplifiedTransaction[] = [];

  if (timeWindow === 'recent10') {
    const split = Math.max(0, allChronological.length - 10);
    priorTransactions = allChronological.slice(0, split);
    windowed = allChronological.slice(split);
  } else if (timeWindow === 'recent25') {
    const split = Math.max(0, allChronological.length - 25);
    priorTransactions = allChronological.slice(0, split);
    windowed = allChronological.slice(split);
  } else if (timeWindow === '30d' || timeWindow === '90d') {
    const dated = allChronological.filter((t) => t.date !== null);
    if (dated.length > 0) {
      const latestDate = dated[dated.length - 1].date!;
      const days = timeWindow === '30d' ? 30 : 90;
      const cutoff = new Date(latestDate.getTime() - days * 86400 * 1000);
      priorTransactions = allChronological.filter(
        (t) => t.date !== null && t.date < cutoff
      );
      windowed = allChronological.filter(
        (t) => t.date === null || t.date >= cutoff
      );
    }
  }

  const openingBalance = round2(
    priorTransactions.reduce((acc, t) => acc + t.rawAmount, 0)
  );
  const hasOpeningBalance = priorTransactions.length > 0;

  // Step 2: Apply category & search filters
  const q = searchQuery.trim().toLowerCase();
  const filtered = windowed.filter((tx) => {
    if (typeFilter === 'charges' && tx.charge <= 0) return false;
    if (typeFilter === 'payments' && tx.credit <= 0) return false;
    if (typeFilter === 'other') {
      const c = tx.classification.toLowerCase();
      const isStandard =
        c.includes('invoice') || c.includes('payment') || c.includes('credit note');
      if (isStandard) return false;
    }
    if (q) {
      const hay = `${tx.reference} ${tx.classification} ${tx.description} ${tx.journalType} ${tx.dateLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const isFilteringWithinWindow = typeFilter !== 'all' || q.length > 0;

  const totalCharges = round2(filtered.reduce((acc, t) => acc + t.charge, 0));
  const totalCredits = round2(filtered.reduce((acc, t) => acc + t.credit, 0));
  const netMovement = round2(totalCharges - totalCredits);
  const closingBalance = isFilteringWithinWindow
    ? round2(
        windowed.length > 0
          ? windowed[windowed.length - 1].runningBalance
          : openingBalance
      )
    : round2(openingBalance + netMovement);

  const firstDated = filtered.find((t) => t.date)?.date ?? null;
  const lastDated =
    [...filtered].reverse().find((t) => t.date)?.date ?? null;

  const displayList =
    sortDirection === 'newest' ? [...filtered].reverse() : filtered;

  return {
    transactions: displayList,
    summary: {
      openingBalance,
      totalCharges,
      totalCredits,
      netMovement,
      closingBalance,
      transactionCount: filtered.length,
      hasOpeningBalance: hasOpeningBalance && !isFilteringWithinWindow,
      periodStartLabel: firstDated ? formatDisplayDate(firstDated) : 'Start',
      periodEndLabel: lastDated ? formatDisplayDate(lastDated) : 'Latest',
    },
    isSubset: hasOpeningBalance || isFilteringWithinWindow,
    hiddenPriorCount: priorTransactions.length,
  };
}
