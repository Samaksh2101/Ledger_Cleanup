import * as XLSX from 'xlsx';
import type {
  FilteredStatementView,
  ProcessedLedger,
  StatementProfile,
} from '../types/ledger';
import { formatMoney } from './sapLedger';

function sanitizeFileSlug(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Customer_Ledger';
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}

function balanceStatusLabel(closingBalance: number): string {
  if (closingBalance > 0) return 'Balance Due';
  if (closingBalance < 0) return 'Credit Balance';
  return 'Account Settled';
}

export async function downloadPdfStatement(
  view: FilteredStatementView,
  profile: StatementProfile,
  baseFilename: string,
  windowLabel: string
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const crcy = profile.currencyCode;
  const fmt = (n: number) => formatMoney(n, crcy, { pdfSafe: true });

  // Top Header Band
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 34, 'F');

  const headerCompany = profile.companyName.trim() || 'Account Statement';
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(headerCompany.length > 26 ? 13.5 : 16);
  doc.text(headerCompany, marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text('Simplified Customer Account Statement', marginX, 21);

  // Right side of header band
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CUSTOMER STATEMENT', pageWidth - marginX, 13, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Statement Date: ${profile.statementDate || 'Current'}`,
    pageWidth - marginX,
    19.5,
    { align: 'right' }
  );
  doc.text(`Scope: ${windowLabel}`, pageWidth - marginX, 25, {
    align: 'right',
  });

  // Customer Info + Closing Balance Card
  let y = 42;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('STATEMENT FOR', marginX, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    profile.customerName.trim() || 'Valued Customer',
    marginX,
    y + 6
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const accountMeta = [
    profile.customerAccount.trim()
      ? `Account: ${profile.customerAccount.trim()}`
      : null,
    `Period: ${view.summary.periodStartLabel} to ${view.summary.periodEndLabel}`,
    `Currency: ${crcy}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(accountMeta, marginX, y + 12);

  // Closing Balance Highlight Box (right side)
  const boxW = 66;
  const boxH = 21;
  const boxX = pageWidth - marginX - boxW;
  const boxY = y - 4;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'FD');

  const statusText = balanceStatusLabel(view.summary.closingBalance);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  if (view.summary.closingBalance > 0) {
    doc.setTextColor(180, 35, 24);
  } else if (view.summary.closingBalance < 0) {
    doc.setTextColor(21, 128, 61);
  } else {
    doc.setTextColor(71, 85, 105);
  }
  doc.text(statusText.toUpperCase(), boxX + boxW - 4, boxY + 6.5, {
    align: 'right',
  });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(
    fmt(Math.abs(view.summary.closingBalance)),
    boxX + boxW - 4,
    boxY + 15.5,
    { align: 'right' }
  );

  // Summary Metrics Strip
  y = 66;
  const metrics = [
    ...(view.summary.hasOpeningBalance
      ? [
          {
            label: 'Brought Forward',
            value: fmt(view.summary.openingBalance),
          },
        ]
      : []),
    {
      label: 'Total Billed (Charges)',
      value: fmt(view.summary.totalCharges),
    },
    {
      label: 'Payments & Credits',
      value: fmt(view.summary.totalCredits),
    },
    {
      label: 'Transactions Shown',
      value: String(view.summary.transactionCount),
    },
  ];

  const colW = contentWidth / metrics.length;
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(marginX, y, contentWidth, 16, 1.5, 1.5, 'S');

  metrics.forEach((m, idx) => {
    const x = marginX + idx * colW;
    if (idx > 0) {
      doc.line(x, y + 3, x, y + 13);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, x + 3.5, y + 5.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(m.value, x + 3.5, y + 12.2);
  });

  // Table rows
  const bodyRows: (string | { content: string; styles?: Record<string, unknown> })[][] = [];

  if (view.summary.hasOpeningBalance) {
    bodyRows.push([
      {
        content: 'Prior',
        styles: { fontStyle: 'italic', textColor: [71, 85, 105] },
      },
      {
        content: 'Brought Forward',
        styles: { fontStyle: 'italic', textColor: [71, 85, 105] },
      },
      {
        content: `Balance from ${view.hiddenPriorCount} earlier transaction${view.hiddenPriorCount === 1 ? '' : 's'}`,
        styles: { fontStyle: 'italic', textColor: [71, 85, 105] },
      },
      '',
      '',
      {
        content: fmt(view.summary.openingBalance),
        styles: { fontStyle: 'bold', textColor: [15, 23, 42] },
      },
    ]);
  }

  for (const tx of view.transactions) {
    const activity = tx.classification
      ? tx.description
        ? `${tx.classification} — ${tx.description}`
        : tx.classification
      : tx.description || tx.journalType || 'Transaction';

    bodyRows.push([
      tx.dateLabel,
      tx.reference,
      activity,
      tx.charge > 0 ? fmt(tx.charge) : '—',
      tx.credit > 0 ? fmt(tx.credit) : '—',
      fmt(tx.runningBalance),
    ]);
  }

  // Closing totals row
  bodyRows.push([
    { content: '', styles: { fillColor: [241, 245, 249] } },
    { content: '', styles: { fillColor: [241, 245, 249] } },
    {
      content: `Period Totals (${statusText})`,
      styles: {
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
      },
    },
    {
      content: fmt(view.summary.totalCharges),
      styles: {
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
      },
    },
    {
      content: fmt(view.summary.totalCredits),
      styles: {
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [21, 128, 61],
      },
    },
    {
      content: fmt(view.summary.closingBalance),
      styles: {
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
      },
    },
  ]);

  autoTable(doc, {
    startY: 88,
    margin: { left: marginX, right: marginX, bottom: 24 },
    head: [
      [
        'Date',
        'Reference',
        'Activity & Details',
        'Charge',
        'Payment / Credit',
        'Balance',
      ],
    ],
    body: bodyRows,
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: { top: 2.8, right: 2.5, bottom: 2.8, left: 2.5 },
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.2 },
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8,
      lineWidth: { top: 0.3, bottom: 0.4 },
      lineColor: [203, 213, 225],
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 29, font: 'courier', fontSize: 7.8 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 27, halign: 'right' },
      4: { cellWidth: 29, halign: 'right', textColor: [21, 128, 61] },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: () => {
      // Footer line & page number added after all pages finish
    },
  });

  // Footer note on final page + pagination on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 16, pageWidth - marginX, pageHeight - 16);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const note =
      profile.footerNote.trim() ||
      'Please review this statement and contact our accounts team with any discrepancies.';
    doc.text(note.slice(0, 115), marginX, pageHeight - 10.5);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 10.5, {
      align: 'right',
    });
  }

  const slug = sanitizeFileSlug(
    profile.customerName.trim() || baseFilename || 'Customer_Statement'
  );
  doc.save(`${slug}_Statement.pdf`);
}

export function downloadExcelWorkbook(
  ledger: ProcessedLedger,
  view: FilteredStatementView,
  profile: StatementProfile,
  baseFilename: string
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Simplified Customer Statement
  const simplifiedHeader: unknown[][] = [
    [profile.companyName.trim() || 'Customer Account Statement'],
    [
      'Customer:',
      profile.customerName.trim() || '—',
      'Account:',
      profile.customerAccount.trim() || '—',
    ],
    [
      'Statement Date:',
      profile.statementDate,
      'Currency:',
      profile.currencyCode,
    ],
    [
      balanceStatusLabel(view.summary.closingBalance) + ':',
      view.summary.closingBalance,
      'Total Billed:',
      view.summary.totalCharges,
      'Total Payments & Credits:',
      view.summary.totalCredits,
    ],
    [],
    [
      'Date',
      'Reference',
      'Activity',
      'Details',
      'Charge',
      'Payment / Credit',
      'Running Balance',
    ],
  ];

  if (view.summary.hasOpeningBalance) {
    simplifiedHeader.push([
      'Prior',
      'Brought Forward',
      'Opening Balance',
      `${view.hiddenPriorCount} earlier transactions`,
      '',
      '',
      view.summary.openingBalance,
    ]);
  }

  for (const tx of view.transactions) {
    simplifiedHeader.push([
      tx.dateLabel,
      tx.reference,
      tx.classification || tx.journalType || 'Transaction',
      tx.description,
      tx.charge > 0 ? tx.charge : '',
      tx.credit > 0 ? tx.credit : '',
      tx.runningBalance,
    ]);
  }

  simplifiedHeader.push([
    '',
    '',
    'Period Totals',
    '',
    view.summary.totalCharges,
    view.summary.totalCredits,
    view.summary.closingBalance,
  ]);

  const wsSimplified = XLSX.utils.aoa_to_sheet(simplifiedHeader);
  wsSimplified['!cols'] = [
    { wch: 15 },
    { wch: 22 },
    { wch: 20 },
    { wch: 34 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSimplified, 'Simplified Statement');

  // Sheet 2: Detailed Cleaned SAP Ledger (preserves original app output)
  if (ledger.cleanedAuditRows.length > 0) {
    const wsDetailed = XLSX.utils.json_to_sheet(ledger.cleanedAuditRows);
    wsDetailed['!cols'] = Object.keys(ledger.cleanedAuditRows[0]).map((k) => ({
      wch: Math.min(34, Math.max(13, k.length + 3)),
    }));
    XLSX.utils.book_append_sheet(wb, wsDetailed, 'Detailed Ledger');
  }

  const slug = sanitizeFileSlug(baseFilename || 'Customer_Ledger');
  XLSX.writeFile(wb, `${slug}_Customer_Ready.xlsx`);
}

export function downloadShareableHtmlStatement(
  view: FilteredStatementView,
  profile: StatementProfile,
  baseFilename: string,
  windowLabel: string
): void {
  const crcy = profile.currencyCode;
  const fmt = (n: number) => formatMoney(n, crcy);
  const status = balanceStatusLabel(view.summary.closingBalance);
  const balanceColor =
    view.summary.closingBalance > 0
      ? '#b42318'
      : view.summary.closingBalance < 0
      ? '#15803d'
      : '#334155';

  const rowsHtml = [
    ...(view.summary.hasOpeningBalance
      ? [
          `<tr class="bf-row">
            <td>Prior</td>
            <td class="mono">Brought Forward</td>
            <td><em>Opening balance from ${view.hiddenPriorCount} earlier transactions</em></td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num bold">${escapeHtml(fmt(view.summary.openingBalance))}</td>
          </tr>`,
        ]
      : []),
    ...view.transactions.map((tx) => {
      const activity = tx.classification || tx.journalType || 'Transaction';
      return `<tr data-search="${escapeHtml(
        `${tx.dateLabel} ${tx.reference} ${activity} ${tx.description}`.toLowerCase()
      )}">
        <td>${escapeHtml(tx.dateLabel)}</td>
        <td class="mono">${escapeHtml(tx.reference)}</td>
        <td>
          <div class="act">${escapeHtml(activity)}</div>
          ${tx.description ? `<div class="desc">${escapeHtml(tx.description)}</div>` : ''}
        </td>
        <td class="num">${tx.charge > 0 ? escapeHtml(fmt(tx.charge)) : '—'}</td>
        <td class="num credit">${tx.credit > 0 ? escapeHtml(fmt(tx.credit)) : '—'}</td>
        <td class="num bold">${escapeHtml(fmt(tx.runningBalance))}</td>
      </tr>`;
    }),
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(profile.customerName || 'Customer')} — Account Statement</title>
<style>
  :root{--ink:#0f172a;--muted:#475569;--line:#e2e8f0;--bg:#f8fafc;--accent:#1d4ed8}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:24px 16px 48px}
  .sheet{max-width:960px;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}
  .top{background:#0f172a;color:#fff;padding:28px 32px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:flex-end}
  .top h1{margin:0;font-size:22px;letter-spacing:-0.02em}
  .top p{margin:4px 0 0;color:#cbd5e1;font-size:13px}
  .meta{text-align:right;font-size:12px;color:#cbd5e1}
  .meta strong{display:block;color:#fff;font-size:13px;margin-bottom:2px}
  .summary{padding:24px 32px;border-bottom:1px solid var(--line);display:grid;grid-template-columns:1.3fr repeat(3,1fr);gap:16px;align-items:center}
  .stat small{display:block;font-size:12px;color:var(--muted);margin-bottom:4px}
  .stat strong{font-size:20px;font-variant-numeric:tabular-nums;display:block}
  .stat.primary strong{font-size:26px;color:${balanceColor}}
  .bar{padding:16px 32px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);background:#fcfdff}
  .bar input{padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;width:280px;max-width:100%;font:inherit}
  .bar button{background:var(--accent);color:#fff;border:0;border-radius:8px;padding:9px 16px;font:600 13px/1 inherit;cursor:pointer}
  .table-wrap{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:left;vertical-align:top}
  th{background:#f8fafc;color:var(--muted);font-weight:600;font-size:12px;white-space:nowrap}
  .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
  .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#334155}
  .credit{color:#15803d}
  .bold{font-weight:600}
  .act{font-weight:600;color:var(--ink)}
  .desc{font-size:12px;color:var(--muted);margin-top:2px}
  .bf-row{background:#f8fafc;color:var(--muted)}
  tfoot td{background:#f8fafc;font-weight:600;border-top:1px solid #cbd5e1}
  .foot{padding:18px 32px;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
  @media(max-width:720px){.summary{grid-template-columns:1fr 1fr}.meta{text-align:left}}
  @media print{.bar{display:none}body{background:#fff;padding:0}.sheet{border:0;border-radius:0}}
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <h1>${escapeHtml(profile.companyName || 'Account Statement')}</h1>
        <p>${escapeHtml(profile.customerName || 'Valued Customer')}${profile.customerAccount ? ` · Account ${escapeHtml(profile.customerAccount)}` : ''}</p>
      </div>
      <div class="meta">
        <strong>Customer Account Statement</strong>
        <div>Statement Date: ${escapeHtml(profile.statementDate)}</div>
        <div>Scope: ${escapeHtml(windowLabel)} · ${escapeHtml(view.summary.periodStartLabel)} to ${escapeHtml(view.summary.periodEndLabel)}</div>
      </div>
    </div>
    <div class="summary">
      <div class="stat primary">
        <small>${escapeHtml(status)}</small>
        <strong>${escapeHtml(fmt(Math.abs(view.summary.closingBalance)))}</strong>
      </div>
      <div class="stat">
        <small>Total Billed</small>
        <strong>${escapeHtml(fmt(view.summary.totalCharges))}</strong>
      </div>
      <div class="stat">
        <small>Payments &amp; Credits</small>
        <strong style="color:#15803d">${escapeHtml(fmt(view.summary.totalCredits))}</strong>
      </div>
      <div class="stat">
        <small>Transactions Shown</small>
        <strong>${view.summary.transactionCount}</strong>
      </div>
    </div>
    <div class="bar">
      <input id="q" type="search" placeholder="Search reference, invoice, or note..." />
      <button onclick="window.print()">Print / Save PDF</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Reference</th>
            <th>Activity</th>
            <th class="num">Charge</th>
            <th class="num">Payment / Credit</th>
            <th class="num">Running Balance</th>
          </tr>
        </thead>
        <tbody id="rows">
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3">Period Totals (${escapeHtml(status)})</td>
            <td class="num">${escapeHtml(fmt(view.summary.totalCharges))}</td>
            <td class="num credit">${escapeHtml(fmt(view.summary.totalCredits))}</td>
            <td class="num">${escapeHtml(fmt(view.summary.closingBalance))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
    <div class="foot">
      <span>${escapeHtml(profile.footerNote || 'Thank you for your business.')}</span>
      <span>${escapeHtml(profile.companyContact || '')}</span>
    </div>
  </div>
  <script>
    const input = document.getElementById('q');
    const trs = Array.from(document.querySelectorAll('#rows tr[data-search]'));
    input.addEventListener('input', () => {
      const term = input.value.trim().toLowerCase();
      trs.forEach(tr => {
        tr.style.display = !term || tr.dataset.search.includes(term) ? '' : 'none';
      });
    });
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = sanitizeFileSlug(
    profile.customerName.trim() || baseFilename || 'Customer_Statement'
  );
  a.href = url;
  a.download = `${slug}_Interactive_Statement.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildCustomerSummaryText(
  view: FilteredStatementView,
  profile: StatementProfile,
  windowLabel: string
): string {
  const crcy = profile.currencyCode;
  const fmt = (n: number) => formatMoney(n, crcy);
  const status = balanceStatusLabel(view.summary.closingBalance);

  const recentLines = view.transactions.slice(0, 6).map((tx) => {
    const type = tx.classification || tx.journalType || 'Entry';
    const amt =
      tx.charge > 0
        ? `+${fmt(tx.charge)} (Charge)`
        : tx.credit > 0
        ? `-${fmt(tx.credit)} (Payment/Credit)`
        : fmt(0);
    return `• ${tx.dateLabel} | ${tx.reference} | ${type} | ${amt} | Bal: ${fmt(tx.runningBalance)}`;
  });

  const lines = [
    `Account Statement — ${profile.customerName.trim() || 'Customer'}`,
    profile.customerAccount.trim()
      ? `Account Ref: ${profile.customerAccount.trim()}`
      : null,
    `From: ${profile.companyName.trim() || 'Accounts Team'}`,
    `Statement Date: ${profile.statementDate} (${windowLabel})`,
    '',
    `${status}: ${fmt(Math.abs(view.summary.closingBalance))}`,
    `Total Billed: ${fmt(view.summary.totalCharges)}`,
    `Total Payments & Credits: ${fmt(view.summary.totalCredits)}`,
    '',
    `Recent Transactions (${Math.min(6, view.transactions.length)} of ${view.transactions.length}):`,
    ...recentLines,
    '',
    profile.footerNote.trim() || null,
  ].filter((line): line is string => line !== null);

  return lines.join('\n');
}
