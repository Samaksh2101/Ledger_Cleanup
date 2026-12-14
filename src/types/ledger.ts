export type RuleCondition = 'Any' | 'Amount < 0' | 'Amount > 0';

export interface ClassificationRule {
  id: string;
  code: string;
  condition: RuleCondition;
  label: string;
}

export interface ColumnMapping {
  journalTypeCol: string;
  amountCol: string;
  referenceCol: string;
  dateCol: string;
  descriptionCol: string;
  currencyCol: string;
  customerCol: string;
  accountCol: string;
}

export interface CleaningOptions {
  excludeMatchingRules: boolean;
  customExclusionText: string;
  addClassification: boolean;
  dropBlankJournalType: boolean;
  selectedColumns: string[];
  rules: ClassificationRule[];
}

export interface StatementProfile {
  companyName: string;
  companyContact: string;
  customerName: string;
  customerAccount: string;
  currencyCode: string;
  statementDate: string;
  footerNote: string;
}

export type TimeWindowFilter = 'all' | '30d' | '90d' | 'recent10' | 'recent25';
export type TypeCategoryFilter = 'all' | 'charges' | 'payments' | 'other';
export type SortDirection = 'newest' | 'oldest';

export interface RawRow {
  __rowIndex: number;
  [key: string]: unknown;
}

export interface SimplifiedTransaction {
  id: string;
  rowIndex: number;
  date: Date | null;
  dateLabel: string;
  reference: string;
  journalType: string;
  classification: string;
  description: string;
  rawAmount: number;
  charge: number;
  credit: number;
  runningBalance: number;
  needsReview: boolean;
  rawRow: RawRow;
}

export interface ProcessedLedger {
  originalCount: number;
  keptCount: number;
  removedCount: number;
  needsReviewCount: number;
  allTransactions: SimplifiedTransaction[];
  cleanedAuditRows: Record<string, unknown>[];
  fullSummary: BalanceSummary;
}

export interface BalanceSummary {
  openingBalance: number;
  totalCharges: number;
  totalCredits: number;
  netMovement: number;
  closingBalance: number;
  transactionCount: number;
  hasOpeningBalance: boolean;
  periodStartLabel: string;
  periodEndLabel: string;
}

export interface FilteredStatementView {
  transactions: SimplifiedTransaction[];
  summary: BalanceSummary;
  isSubset: boolean;
  hiddenPriorCount: number;
}
