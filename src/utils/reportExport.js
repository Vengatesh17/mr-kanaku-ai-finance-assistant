import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatInrCsv = (amount) => {
  const num = Number(amount) || 0;
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return num < 0 ? `-₹${abs}` : `₹${abs}`;
};

const formatInrPdf = (amount) => {
  const num = Number(amount) || 0;
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  return num < 0 ? `-INR ${abs}` : `INR ${abs}`;
};

const escapeCsvCell = (value) => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const buildFilenameBase = (preset) => {
  const today = new Date().toISOString().slice(0, 10);
  const safePreset = String(preset || 'report').replace(/[^a-z0-9_-]/gi, '_');
  return `mr-kanaku-report-${safePreset}-${today}`;
};

/**
 * Exports financial summary, monthly breakdown, category breakdown, and transaction details to CSV.
 */
export function exportReportCsv({
  userEmail,
  dateRange,
  summary,
  monthly = [],
  categories = [],
  transactions = []
}) {
  const lines = [];
  const addRow = (...cells) => {
    lines.push(cells.map(escapeCsvCell).join(','));
  };

  addRow('MR Kanaku - Financial Report');
  addRow('User', userEmail || 'Authenticated User');
  addRow('Period', dateRange?.label || 'Selected Range');
  addRow('Date Range', `${dateRange?.startDate || ''} to ${dateRange?.endDate || ''}`);
  addRow('Generated At', new Date().toLocaleString('en-IN'));
  lines.push('');

  addRow('FINANCIAL SUMMARY');
  addRow('Metric', 'Value');
  addRow('Total Income', formatInrCsv(summary?.totalIncome));
  addRow('Total Expenses', formatInrCsv(summary?.totalExpenses));
  addRow('Net Savings', formatInrCsv(summary?.netSavings));
  addRow('Savings Rate (%)', `${Number(summary?.savingsRate || 0).toFixed(2)}%`);
  addRow('Total Transactions', summary?.transactionCount ?? transactions.length);
  lines.push('');

  addRow('MONTHLY FINANCIAL SUMMARY');
  addRow('Month', 'Income', 'Expenses', 'Net Savings', 'Savings Rate (%)', 'Transactions');
  if (monthly.length === 0) {
    addRow('No monthly records in range');
  } else {
    monthly.forEach((m) => {
      addRow(
        m.label || m.yearMonth,
        formatInrCsv(m.income),
        formatInrCsv(m.expenses),
        formatInrCsv(m.netSavings),
        `${Number(m.savingsRate || 0).toFixed(2)}%`,
        m.transactionCount ?? 0
      );
    });
  }
  lines.push('');

  addRow('EXPENSE CATEGORY BREAKDOWN');
  addRow('Category', 'Total Spent', 'Share (%)', 'Transactions');
  if (categories.length === 0) {
    addRow('No expense categories in range');
  } else {
    categories.forEach((c) => {
      addRow(
        c.category,
        formatInrCsv(c.amount),
        `${Number(c.percentage || 0).toFixed(2)}%`,
        c.count ?? 0
      );
    });
  }
  lines.push('');

  addRow('TRANSACTION DETAILS');
  addRow('Date', 'Type', 'Category', 'Description', 'Amount');
  if (transactions.length === 0) {
    addRow('No transactions in range');
  } else {
    transactions.forEach((tx) => {
      addRow(
        tx.date || '',
        tx.type === 'income' ? 'Income' : 'Expense',
        tx.category || '',
        tx.description || '-',
        formatInrCsv(tx.amount)
      );
    });
  }

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${buildFilenameBase(dateRange?.preset)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads a formatted PDF financial report with summaries, categories, and transactions.
 */
export function exportReportPdf({
  userEmail,
  dateRange,
  summary,
  monthly = [],
  categories = [],
  transactions = []
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(10, 13, 19);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setDrawColor(212, 157, 79);
  doc.setLineWidth(1.5);
  doc.line(0, 88, pageWidth, 88);

  doc.setTextColor(223, 167, 82);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MR KANAKU', 40, 36);

  doc.setTextColor(243, 244, 246);
  doc.setFontSize(12);
  doc.text('Personal Finance & Investment Report', 40, 56);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 188, 200);
  doc.text(`Account: ${userEmail || 'Authenticated User'}`, pageWidth - 40, 34, { align: 'right' });
  doc.text(
    `Period: ${dateRange?.label || 'Selected Range'} (${dateRange?.startDate || ''} to ${dateRange?.endDate || ''})`,
    pageWidth - 40,
    50,
    { align: 'right' }
  );
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - 40, 66, { align: 'right' });

  let cursorY = 110;

  // 1. Financial Summary Table
  doc.setTextColor(25, 28, 35);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Financial Summary', 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    head: [['Metric', 'Value']],
    body: [
      ['Total Income', formatInrPdf(summary?.totalIncome)],
      ['Total Expenses', formatInrPdf(summary?.totalExpenses)],
      ['Net Savings', formatInrPdf(summary?.netSavings)],
      ['Savings Rate', `${Number(summary?.savingsRate || 0).toFixed(2)}%`],
      ['Total Transactions', String(summary?.transactionCount ?? transactions.length)]
    ],
    theme: 'grid',
    headStyles: { fillColor: [19, 22, 28], textColor: [223, 167, 82], fontStyle: 'bold' },
    styles: { fontSize: 9.5, cellPadding: 6 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 40, right: 40 }
  });

  cursorY = doc.lastAutoTable.finalY + 20;

  // 2. Category Breakdown Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Expense Category Breakdown', 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    head: [['Category', 'Transactions', 'Share (%)', 'Amount']],
    body:
      categories.length > 0
        ? categories.map((c) => [
            c.category,
            String(c.count ?? 0),
            `${Number(c.percentage || 0).toFixed(2)}%`,
            formatInrPdf(c.amount)
          ])
        : [['No expenses recorded in this period', '-', '-', formatInrPdf(0)]],
    theme: 'grid',
    headStyles: { fillColor: [19, 22, 28], textColor: [223, 167, 82], fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 5 },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' }
    },
    margin: { left: 40, right: 40 }
  });

  cursorY = doc.lastAutoTable.finalY + 20;

  // 3. Monthly Financial Summary Table
  if (monthly.length > 0) {
    if (cursorY > doc.internal.pageSize.getHeight() - 140) {
      doc.addPage();
      cursorY = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('3. Monthly Financial Summary', 40, cursorY);

    autoTable(doc, {
      startY: cursorY + 8,
      head: [['Month', 'Income', 'Expenses', 'Net Savings', 'Savings Rate']],
      body: monthly.map((m) => [
        m.label || m.yearMonth,
        formatInrPdf(m.income),
        formatInrPdf(m.expenses),
        formatInrPdf(m.netSavings),
        `${Number(m.savingsRate || 0).toFixed(2)}%`
      ]),
      theme: 'grid',
      headStyles: { fillColor: [19, 22, 28], textColor: [223, 167, 82], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 5 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' }
      },
      margin: { left: 40, right: 40 }
    });

    cursorY = doc.lastAutoTable.finalY + 20;
  }

  // 4. Transaction Details Table
  if (cursorY > doc.internal.pageSize.getHeight() - 140) {
    doc.addPage();
    cursorY = 48;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Transaction Details', 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    head: [['Date', 'Type', 'Category', 'Description', 'Amount']],
    body:
      transactions.length > 0
        ? transactions.map((tx) => [
            tx.date || '',
            tx.type === 'income' ? 'Income' : 'Expense',
            tx.category || '',
            tx.description || '-',
            formatInrPdf(tx.amount)
          ])
        : [['-', '-', 'No transactions in selected date range', '-', formatInrPdf(0)]],
    theme: 'striped',
    headStyles: { fillColor: [19, 22, 28], textColor: [223, 167, 82], fontStyle: 'bold' },
    styles: { fontSize: 8.5, cellPadding: 4.5 },
    columnStyles: {
      4: { halign: 'right', fontStyle: 'bold' }
    },
    margin: { left: 40, right: 40 }
  });

  // Page Footer
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120, 125, 135);
    doc.text(
      `MR Kanaku Financial Report  •  Page ${i} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 20,
      { align: 'center' }
    );
  }

  doc.save(`${buildFilenameBase(dateRange?.preset)}.pdf`);
}
