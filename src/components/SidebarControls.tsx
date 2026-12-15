import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type {
  ClassificationRule,
  CleaningOptions,
  ColumnMapping,
  StatementProfile,
} from '../types/ledger';
import { CURRENCY_OPTIONS } from '../utils/sapLedger';

interface SidebarControlsProps {
  fileName: string;
  fileSize: number | null;
  sheetNames: string[];
  activeSheetIndex: number;
  headers: string[];
  parseWarning: string | null;
  parseError: string | null;
  hasWorkbook: boolean;
  options: CleaningOptions;
  mapping: ColumnMapping;
  profile: StatementProfile;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onSheetChange: (index: number) => void;
  onOptionsChange: (next: CleaningOptions) => void;
  onMappingChange: (next: ColumnMapping) => void;
  onProfileChange: (next: StatementProfile) => void;
  onResetOptions: () => void;
}

export const SidebarControls: React.FC<SidebarControlsProps> = ({
  fileName,
  fileSize,
  sheetNames,
  activeSheetIndex,
  headers,
  parseWarning,
  parseError,
  hasWorkbook,
  options,
  mapping,
  profile,
  onFileSelected,
  onLoadSample,
  onSheetChange,
  onOptionsChange,
  onMappingChange,
  onProfileChange,
  onResetOptions,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [mappingOpen, setMappingOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFileSelected(f);
  };

  const updateRuleLabel = (id: string, label: string) => {
    const updated: ClassificationRule[] = options.rules.map((r) =>
      r.id === id ? { ...r, label } : r
    );
    onOptionsChange({ ...options, rules: updated });
  };

  const toggleColumn = (col: string) => {
    const exists = options.selectedColumns.includes(col);
    const next = exists
      ? options.selectedColumns.filter((c) => c !== col)
      : [...options.selectedColumns, col];
    onOptionsChange({ ...options, selectedColumns: next });
  };

  return (
    <aside className="no-print w-full lg:w-[340px] shrink-0 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
      {/* Section 1: Upload SAP Ledger */}
      <div className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          1. SAP Ledger File
        </h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`border border-dashed rounded-lg px-4 py-5 text-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
            isDragging
              ? 'border-blue-600 bg-blue-50/70'
              : 'border-slate-300 bg-slate-50/70 hover:border-blue-500 hover:bg-blue-50/30'
          }`}
        >
          <Upload
            className="w-5 h-5 mx-auto text-slate-500 mb-2"
            strokeWidth={1.75}
          />
          <p className="text-sm font-medium text-slate-800">
            Choose or drop Excel file
          </p>
          <p className="text-xs text-slate-500 mt-1">
            .xlsx, .xls, .xlsm, or .csv · stays in browser
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.xlsm,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-800 font-medium transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Load sample SAP ledger
          </button>
          {hasWorkbook && (
            <span className="text-slate-500 truncate max-w-[160px]" title={fileName}>
              {fileName}
            </span>
          )}
        </div>

        {hasWorkbook && fileSize !== null && (
          <p className="mt-2.5 text-xs text-emerald-700 bg-emerald-50/70 border border-emerald-200/80 rounded-lg px-3 py-2">
            Loaded: {fileName} · {(fileSize / 1024).toFixed(1)} KB
          </p>
        )}

        {parseWarning && (
          <p className="mt-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Notice: {parseWarning}
          </p>
        )}

        {parseError && (
          <p className="mt-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            Error: {parseError}
          </p>
        )}

        {sheetNames.length > 0 && (
          <div className="mt-3.5">
            <label
              htmlFor="sheet-select"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Worksheet
            </label>
            <select
              id="sheet-select"
              value={activeSheetIndex}
              onChange={(e) => onSheetChange(Number(e.target.value))}
              className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {sheetNames.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Section 2: Customer Statement Header */}
      <div className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          2. Statement Details
        </h2>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="customer-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Customer Name
            </label>
            <input
              id="customer-name"
              type="text"
              value={profile.customerName}
              onChange={(e) =>
                onProfileChange({ ...profile, customerName: e.target.value })
              }
              placeholder="e.g. Apex Precision Components"
              className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="customer-account"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Account ID
              </label>
              <input
                id="customer-account"
                type="text"
                value={profile.customerAccount}
                onChange={(e) =>
                  onProfileChange({
                    ...profile,
                    customerAccount: e.target.value,
                  })
                }
                placeholder="104829"
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="currency-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Currency
              </label>
              <select
                id="currency-select"
                value={profile.currencyCode}
                onChange={(e) =>
                  onProfileChange({ ...profile, currencyCode: e.target.value })
                }
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="company-name"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Your Company Name
            </label>
            <input
              id="company-name"
              type="text"
              value={profile.companyName}
              onChange={(e) =>
                onProfileChange({ ...profile, companyName: e.target.value })
              }
              placeholder="e.g. Anheuser Busch InBev India Limited"
              className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="statement-note"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Statement Footer Note
            </label>
            <textarea
              id="statement-note"
              rows={2}
              value={profile.footerNote}
              onChange={(e) =>
                onProfileChange({ ...profile, footerNote: e.target.value })
              }
              placeholder="Payment instructions or accounts contact email"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none resize-y"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Cleaning & SAP Classification */}
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            3. Cleaning Rules
          </h2>
          <button
            type="button"
            onClick={onResetOptions}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div className="space-y-2.5 text-sm text-slate-700">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={options.excludeMatchingRules}
              onChange={(e) =>
                onOptionsChange({
                  ...options,
                  excludeMatchingRules: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs leading-5">
              Exclude internal “MATCHING RULES” rows
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={options.addClassification}
              onChange={(e) =>
                onOptionsChange({
                  ...options,
                  addClassification: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs leading-5">
              Classify journal entries for customers
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={options.dropBlankJournalType}
              onChange={(e) =>
                onOptionsChange({
                  ...options,
                  dropBlankJournalType: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span className="text-xs leading-5">
              Remove rows with blank Journal Entry Type
            </span>
          </label>
        </div>

        <div className="mt-3.5">
          <label
            htmlFor="exclude-text"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Also exclude when Reference contains
          </label>
          <textarea
            id="exclude-text"
            rows={2}
            value={options.customExclusionText}
            onChange={(e) =>
              onOptionsChange({
                ...options,
                customExclusionText: e.target.value,
              })
            }
            placeholder={'One phrase per line, e.g.\nINTERNAL CLEARING\nDO NOT SHARE'}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none resize-y"
          />
        </div>

        {/* Collapsible: Classification Rules */}
        <div className="mt-4 pt-3.5 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setRulesOpen((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 hover:text-slate-950"
          >
            <span>Journal Entry Classification Rules</span>
            {rulesOpen ? (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {rulesOpen && (
            <div className="mt-2.5 space-y-1.5">
              <div className="grid grid-cols-[44px_82px_1fr] gap-1.5 text-[11px] font-medium text-slate-500 px-0.5">
                <span>Code</span>
                <span>Condition</span>
                <span>Customer Label</span>
              </div>
              {options.rules.map((rule) => (
                <div
                  key={rule.id}
                  className="grid grid-cols-[44px_82px_1fr] gap-1.5 items-center"
                >
                  <span className="font-mono text-xs font-medium text-slate-700 bg-slate-100 rounded px-1.5 py-1 text-center">
                    {rule.code}
                  </span>
                  <span className="text-[11px] text-slate-600 truncate">
                    {rule.condition}
                  </span>
                  <input
                    type="text"
                    value={rule.label}
                    aria-label={`${rule.code} ${rule.condition} label`}
                    onChange={(e) => updateRuleLabel(rule.id, e.target.value)}
                    className="h-7 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collapsible: Column Mapping */}
        {headers.length > 0 && (
          <div className="mt-3.5 pt-3.5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setMappingOpen((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 hover:text-slate-950"
            >
              <span>Column Mapping</span>
              {mappingOpen ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {mappingOpen && (
              <div className="mt-2.5 space-y-2">
                {(
                  [
                    ['dateCol', 'Date Column'],
                    ['referenceCol', 'Reference Column'],
                    ['journalTypeCol', 'Journal Entry Type'],
                    ['amountCol', 'Amount Column'],
                    ['descriptionCol', 'Description / Text'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                      {label}
                    </label>
                    <select
                      value={mapping[key]}
                      onChange={(e) =>
                        onMappingChange({ ...mapping, [key]: e.target.value })
                      }
                      className="w-full h-8 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="">Not mapped</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collapsible: Detailed Excel Export Columns */}
        {headers.length > 0 && (
          <div className="mt-3.5 pt-3.5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setColumnsOpen((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 hover:text-slate-950"
            >
              <span>
                Detailed Export Columns ({options.selectedColumns.length}/
                {headers.length})
              </span>
              {columnsOpen ? (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {columnsOpen && (
              <div className="mt-2.5 max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {headers.map((h) => (
                  <label
                    key={h}
                    className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={options.selectedColumns.includes(h)}
                      onChange={() => toggleColumn(h)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span className="truncate">{h}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
