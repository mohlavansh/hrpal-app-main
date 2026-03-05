import React, { useMemo, useState } from 'react';
import { getEmployees, getPayroll, getFinanceSettings } from '@/lib/store';
import { DEPARTMENTS } from '@/types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FileBarChart, Download } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

const COLORS = [
  '#4285F4', '#34A853', '#FBBC05', '#EA4335', '#8AB4F8', '#81C995', '#FDE293', '#F28B82', '#1A73E8', '#188038'
];

function computeFinancialYear(month: string): string {
  const [year, m] = month.split('-').map(Number);
  if (m >= 4) return `${year}-${(year + 1).toString().slice(2)}`;
  return `${year - 1}-${year.toString().slice(2)}`;
}

const Reports = () => {
  const employees = useMemo(() => getEmployees(), []);
  const payroll = useMemo(() => getPayroll(), []);
  const settings = useMemo(() => getFinanceSettings(), []);
  const pfPercent = settings.pfPercentage || 12;

  const paidPayroll = useMemo(() => payroll.filter(p => p.paymentStatus === 'paid' || p.status === 'approved'), [payroll]);

  // Summary cards
  const totalGross = paidPayroll.reduce((s, p) => s + p.grossSalary, 0);
  const totalPF = paidPayroll.reduce((s, p) => s + (p.pfDeduction || 0), 0);
  const totalNet = paidPayroll.reduce((s, p) => s + p.netSalary, 0);
  const totalSpent = totalNet;
  const uniqueEmployees = new Set(paidPayroll.map(p => p.employeeId)).size;

  // Report filters
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reportYear, setReportYear] = useState(new Date().getFullYear().toString());
  const [reportFY, setReportFY] = useState(computeFinancialYear(new Date().toISOString().slice(0, 7)));

  const allFYs = useMemo(() => {
    const fys = new Set(paidPayroll.filter(p => p.financialYear).map(p => p.financialYear));
    fys.add(computeFinancialYear(new Date().toISOString().slice(0, 7)));
    return Array.from(fys).sort().reverse();
  }, [paidPayroll]);

  const years = useMemo(() => {
    const yrs = new Set(paidPayroll.map(p => p.month.split('-')[0]));
    yrs.add(new Date().getFullYear().toString());
    return Array.from(yrs).sort().reverse();
  }, [paidPayroll]);

  // Monthly report data
  const monthlyData = useMemo(() => {
    return paidPayroll.filter(p => p.month === reportMonth).map(p => {
      const emp = employees.find(e => e.id === p.employeeId);
      return {
        name: emp?.fullName || 'Unknown',
        department: emp?.department || '-',
        basic: p.basicSalary,
        gross: p.grossSalary,
        pf: p.pfDeduction || 0,
        net: p.netSalary,
        status: p.paymentStatus || (p.status === 'approved' ? 'paid' : p.status),
      };
    });
  }, [paidPayroll, reportMonth, employees]);

  // Yearly chart data
  const yearlyData = useMemo(() => {
    const months: { month: string; total: number; pf: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const m = `${reportYear}-${String(i + 1).padStart(2, '0')}`;
      const recs = paidPayroll.filter(p => p.month === m);
      months.push({
        month: new Date(+reportYear, i).toLocaleDateString('en-US', { month: 'short' }),
        total: recs.reduce((s, p) => s + p.netSalary, 0),
        pf: recs.reduce((s, p) => s + (p.pfDeduction || 0), 0),
      });
    }
    return months;
  }, [paidPayroll, reportYear]);

  // FY data
  const fyData = useMemo(() => {
    const fyRecs = paidPayroll.filter(p => p.financialYear === reportFY);
    const [startYear] = reportFY.split('-').map(Number);
    const months: { month: string; total: number; pf: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const yr = i >= 9 ? startYear + 1 : startYear;
      const mo = ((i + 3) % 12) + 1;
      const m = `${yr}-${String(mo).padStart(2, '0')}`;
      const recs = fyRecs.filter(p => p.month === m);
      months.push({
        month: new Date(yr, mo - 1).toLocaleDateString('en-US', { month: 'short' }),
        total: recs.reduce((s, p) => s + p.netSalary, 0),
        pf: recs.reduce((s, p) => s + (p.pfDeduction || 0), 0),
      });
    }
    return months;
  }, [paidPayroll, reportFY]);

  const fyTotal = useMemo(() => {
    const recs = paidPayroll.filter(p => p.financialYear === reportFY);
    return {
      net: recs.reduce((s, p) => s + p.netSalary, 0),
      pf: recs.reduce((s, p) => s + (p.pfDeduction || 0), 0),
      gross: recs.reduce((s, p) => s + p.grossSalary, 0),
    };
  }, [paidPayroll, reportFY]);

  // Department distribution
  const deptDistribution = useMemo(() => {
    const activeEmployees = employees.filter(e => e.status === 'active');
    const map: Record<string, number> = {};
    activeEmployees.forEach(e => { map[e.department] = (map[e.department] || 0) + 1; });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [employees]);

  // Monthly Summary Data Filtering & Calculations
  const [summaryMonth, setSummaryMonth] = useState(new Date().toISOString().slice(0, 7));
  const [summaryOnlyPaid, setSummaryOnlyPaid] = useState(true);

  const summaryData = useMemo(() => {
    // Determine the base set of records for the month
    const baseRecords = payroll.filter(p => p.month === summaryMonth);

    // Apply the paid/approved filter if toggled on
    const filteredRecords = summaryOnlyPaid
      ? baseRecords.filter(p => p.paymentStatus === 'paid' || p.status === 'approved')
      : baseRecords;

    // Calculate Paid vs Pending counts
    const paidCount = baseRecords.filter(p => p.paymentStatus === 'paid' || p.status === 'approved').length;
    const pendingCount = baseRecords.length - paidCount;

    // Totals
    const totalGross = filteredRecords.reduce((s, p) => s + p.grossSalary, 0);
    const totalPF = filteredRecords.reduce((s, p) => s + (p.pfDeduction || 0), 0);
    const totalLossOfPay = filteredRecords.reduce((s, p) => s + (p.lossOfPay || 0), 0);
    const totalDeductions = totalPF + totalLossOfPay;
    const totalNet = filteredRecords.reduce((s, p) => s + p.netSalary, 0);

    // Department Breakdown
    const deptMap: Record<string, number> = {};
    filteredRecords.forEach(p => {
      const emp = employees.find(e => e.id === p.employeeId);
      if (emp) {
        deptMap[emp.department] = (deptMap[emp.department] || 0) + p.netSalary;
      }
    });
    const deptDistribution = Object.entries(deptMap).map(([name, value]) => ({ name, value }));

    // Attendance Summary
    const attendanceStats = filteredRecords.reduce((acc, p) => ({
      workingDays: acc.workingDays + (p.workingDays || 0),
      presentDays: acc.presentDays + (p.presentDays || 0),
      absentDays: acc.absentDays + (p.absentDays || 0),
      halfDays: acc.halfDays + (p.halfDays || 0),
    }), { workingDays: 0, presentDays: 0, absentDays: 0, halfDays: 0 });

    return {
      records: filteredRecords,
      totals: { gross: totalGross, pf: totalPF, deductions: totalDeductions, net: totalNet },
      counts: { paid: paidCount, pending: pendingCount, total: baseRecords.length },
      deptDistribution,
      attendanceStats
    };
  }, [payroll, employees, summaryMonth, summaryOnlyPaid]);

  // Export functions
  const exportSummaryPDF = () => {
    const doc = new jsPDF();
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Monthly Salary Total Report', 14, 14);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Period: ${summaryMonth}  |  Generated: ${new Date().toLocaleDateString()}`, 14, 22);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Summary Overview', 14, 40);

    // Summary Overview Table
    autoTable(doc, {
      startY: 45,
      head: [['Metric', 'Amount']],
      body: [
        ['Total Gross Salary', `Rs. ${summaryData.totals.gross.toLocaleString()}`],
        [`Total PF Deduction (${pfPercent}%)`, `Rs. ${summaryData.totals.pf.toLocaleString()}`],
        ['Total Other Deductions (LOP)', `Rs. ${(summaryData.totals.deductions - summaryData.totals.pf).toLocaleString()}`],
        ['Total Net Salary Spent', `Rs. ${summaryData.totals.net.toLocaleString()}`],
        ['Salary Status', `${summaryData.counts.paid} Paid / ${summaryData.counts.pending} Pending`],
      ],
      theme: 'grid',
      styles: { fontSize: 10, cellPadding: 3 },
      headStyles: { fillColor: [248, 250, 252], textColor: [15, 23, 42] }
    });

    let currentY = (doc as any).lastAutoTable.finalY + 15;

    // Attendance Summary Table
    doc.setFont('helvetica', 'bold');
    doc.text('Attendance & Days Summary', 14, currentY);
    autoTable(doc, {
      startY: currentY + 5,
      head: [['Working Days (Total)', 'Full Days Present', 'Half Days', 'Absent Days/LOP']],
      body: [
        [
          summaryData.attendanceStats.workingDays.toString(),
          summaryData.attendanceStats.presentDays.toString(),
          summaryData.attendanceStats.halfDays.toString(),
          summaryData.attendanceStats.absentDays.toString()
        ]
      ],
      theme: 'grid',
      styles: { fontSize: 10, cellPadding: 3 },
      headStyles: { fillColor: [248, 250, 252], textColor: [15, 23, 42] }
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    // Department Breakdown Table
    doc.setFont('helvetica', 'bold');
    doc.text('Department Wise Net Salary Breakdown', 14, currentY);
    autoTable(doc, {
      startY: currentY + 5,
      head: [['Department', 'Total Net Salary']],
      body: summaryData.deptDistribution.map(d => [d.name, `Rs. ${d.value.toLocaleString()}`]),
      foot: [['Total', `Rs. ${summaryData.totals.net.toLocaleString()}`]],
      theme: 'grid',
      styles: { fontSize: 10, cellPadding: 3 },
      headStyles: { fillColor: [248, 250, 252], textColor: [15, 23, 42] },
      footStyles: { fillColor: [20, 184, 166], textColor: [255, 255, 255] },
    });

    doc.save(`Monthly_Salary_Total_Report_${summaryMonth}.pdf`);
  };

  const exportSummaryExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Overview
    const overviewData = [
      { Metric: 'Report Period', Value: summaryMonth },
      { Metric: 'Total Gross Salary', Value: summaryData.totals.gross },
      { Metric: `Total PF Deduction (${pfPercent}%)`, Value: summaryData.totals.pf },
      { Metric: 'Total Other Deductions', Value: summaryData.totals.deductions - summaryData.totals.pf },
      { Metric: 'Total Net Salary', Value: summaryData.totals.net },
      { Metric: 'Paid Records', Value: summaryData.counts.paid },
      { Metric: 'Pending Records', Value: summaryData.counts.pending }
    ];
    const wsOverview = XLSX.utils.json_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, wsOverview, 'Summary Overview');

    // Sheet 2: Department Breakdown
    const wsDept = XLSX.utils.json_to_sheet(summaryData.deptDistribution.map(d => ({
      Department: d.name,
      'Net Salary Total': d.value
    })));
    XLSX.utils.book_append_sheet(wb, wsDept, 'Department Breakdown');

    // Sheet 3: Attendance Summary
    const wsAtt = XLSX.utils.json_to_sheet([{
      'Total Working Days Counted': summaryData.attendanceStats.workingDays,
      'Total Present Days': summaryData.attendanceStats.presentDays,
      'Total Half Days': summaryData.attendanceStats.halfDays,
      'Total Absent/LOP Days': summaryData.attendanceStats.absentDays,
    }]);
    XLSX.utils.book_append_sheet(wb, wsAtt, 'Attendance Summary');

    XLSX.writeFile(wb, `Monthly_Salary_Total_Report_${summaryMonth}.xlsx`);
  };

  const exportPDF = (data: typeof monthlyData, title: string, period: string) => {
    const doc = new jsPDF();
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('PayrollPro — ' + title, 14, 14);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Period: ${period}  |  Generated: ${new Date().toLocaleDateString()}`, 14, 22);

    doc.setTextColor(30, 41, 59);

    const totalPf = data.reduce((s, r) => s + r.pf, 0);
    const totalNet = data.reduce((s, r) => s + r.net, 0);

    autoTable(doc, {
      startY: 38,
      head: [['Employee', 'Department', 'Basic', 'Gross', 'PF (' + pfPercent + '%)', 'Net', 'Status']],
      body: data.map(r => [r.name, r.department, `₹${r.basic.toLocaleString()}`, `₹${r.gross.toLocaleString()}`, `₹${r.pf.toLocaleString()}`, `₹${r.net.toLocaleString()}`, r.status]),
      foot: [['', '', '', '', `₹${totalPf.toLocaleString()}`, `₹${totalNet.toLocaleString()}`, '']],
      headStyles: { fillColor: [30, 41, 59], fontSize: 8 },
      footStyles: { fillColor: [20, 184, 166], textColor: [255, 255, 255] },
      styles: { fontSize: 8, cellPadding: 3 },
      didParseCell: function (data) {
        if (data.column.index === 4) {
          data.cell.styles.textColor = [239, 68, 68];
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    doc.save(`${title.replace(/\s+/g, '_')}_${period}.pdf`);
  };

  const exportExcel = (data: typeof monthlyData, title: string) => {
    const ws = XLSX.utils.json_to_sheet(data.map(r => ({
      'Employee': r.name,
      'Department': r.department,
      'Basic Salary': r.basic,
      'Gross Salary': r.gross,
      [`PF Deduction (${pfPercent}%)`]: r.pf,
      'Net Salary': r.net,
      'Status': r.status,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${title.replace(/\s+/g, '_')}.xlsx`);
  };

  const exportCSV = (data: typeof monthlyData, title: string) => {
    const headers = ['Employee', 'Department', 'Basic Salary', 'Gross Salary', `PF Deduction (${pfPercent}%)`, 'Net Salary', 'Status'];
    const rows = data.map(r => [r.name, r.department, r.basic, r.gross, r.pf, r.net, r.status].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportYearlyPDF = () => {
    const doc = new jsPDF();
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('PayrollPro — Yearly Summary Report', 14, 14);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Calendar Year: ${reportYear}  |  Generated: ${new Date().toLocaleDateString()}`, 14, 22);

    doc.setTextColor(30, 41, 59);

    const totalNet = yearlyData.reduce((s, r) => s + r.total, 0);
    const totalPf = yearlyData.reduce((s, r) => s + r.pf, 0);
    const totalOutflow = totalNet + totalPf;

    autoTable(doc, {
      startY: 38,
      head: [['Month', 'Net Salary Spent', `PF Collected (${pfPercent}%)`, 'Total Outflow']],
      body: yearlyData.map(r => [r.month, `Rs. ${r.total.toLocaleString()}`, `Rs. ${r.pf.toLocaleString()}`, `Rs. ${(r.total + r.pf).toLocaleString()}`]),
      foot: [['Total', `Rs. ${totalNet.toLocaleString()}`, `Rs. ${totalPf.toLocaleString()}`, `Rs. ${totalOutflow.toLocaleString()}`]],
      headStyles: { fillColor: [30, 41, 59], fontSize: 10 },
      footStyles: { fillColor: [20, 184, 166], textColor: [255, 255, 255] },
      styles: { fontSize: 9, cellPadding: 4 },
    });

    doc.save(`Yearly_Report_${reportYear}.pdf`);
  };

  const exportFYPDF = () => {
    const doc = new jsPDF();
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('PayrollPro — Financial Year Report', 14, 14);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Financial Year: FY ${reportFY}  |  Generated: ${new Date().toLocaleDateString()}`, 14, 22);

    doc.setTextColor(30, 41, 59);

    const totalNet = fyData.reduce((s, r) => s + r.total, 0);
    const totalPf = fyData.reduce((s, r) => s + r.pf, 0);
    const totalOutflow = totalNet + totalPf;

    autoTable(doc, {
      startY: 38,
      head: [['Month', 'Net Salary Spent', `PF Collected (${pfPercent}%)`, 'Total Outflow']],
      body: fyData.map(r => [r.month, `Rs. ${r.total.toLocaleString()}`, `Rs. ${r.pf.toLocaleString()}`, `Rs. ${(r.total + r.pf).toLocaleString()}`]),
      foot: [['Total', `Rs. ${totalNet.toLocaleString()}`, `Rs. ${totalPf.toLocaleString()}`, `Rs. ${totalOutflow.toLocaleString()}`]],
      headStyles: { fillColor: [30, 41, 59], fontSize: 10 },
      footStyles: { fillColor: [20, 184, 166], textColor: [255, 255, 255] },
      styles: { fontSize: 9, cellPadding: 4 },
    });

    doc.save(`FY_Report_${reportFY.replace('/', '-')}.pdf`);
  };

  const exportYearlyExcel = () => {
    const ws = XLSX.utils.json_to_sheet(yearlyData.map(r => ({
      'Month': r.month,
      'Net Salary Spent': r.total,
      [`PF Collected (${pfPercent}%)`]: r.pf,
      'Total Outflow': r.total + r.pf
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Yearly_Report_${reportYear}`);
    XLSX.writeFile(wb, `Yearly_Report_${reportYear}.xlsx`);
  };

  const exportYearlyCSV = () => {
    const headers = ['Month', 'Net Salary Spent', `PF Collected (${pfPercent}%)`, 'Total Outflow'];
    const rows = yearlyData.map(r => [r.month, r.total, r.pf, r.total + r.pf].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Yearly_Report_${reportYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportFYExcel = () => {
    const ws = XLSX.utils.json_to_sheet(fyData.map(r => ({
      'Month': r.month,
      'Net Salary Spent': r.total,
      [`PF Collected (${pfPercent}%)`]: r.pf,
      'Total Outflow': r.total + r.pf
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `FY_Report_${reportFY}`);
    XLSX.writeFile(wb, `FY_Report_${reportFY}.xlsx`);
  };

  const exportFYCSV = () => {
    const headers = ['Month', 'Net Salary Spent', `PF Collected (${pfPercent}%)`, 'Total Outflow'];
    const rows = fyData.map(r => [r.month, r.total, r.pf, r.total + r.pf].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FY_Report_${reportFY.replace('/', '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Reports</h1>
        <p className="page-subtitle">Payroll analytics, reports and exports</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
        <div className="stat-card">
          <p className="text-sm font-medium text-muted-foreground">Total Spent</p>
          <p className="text-3xl font-semibold text-foreground mt-2">₹{totalSpent.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm font-medium text-muted-foreground">Total Gross</p>
          <p className="text-3xl font-semibold text-foreground mt-2">₹{totalGross.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm font-medium text-destructive">Total PF</p>
          <p className="text-3xl font-semibold text-destructive mt-2">₹{totalPF.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm font-medium text-muted-foreground">Net Paid</p>
          <p className="text-3xl font-semibold text-foreground mt-2">₹{totalNet.toLocaleString()}</p>
        </div>
        <div className="stat-card">
          <p className="text-sm font-medium text-muted-foreground">Employees Paid</p>
          <p className="text-3xl font-semibold text-foreground mt-2">{uniqueEmployees}</p>
        </div>
      </div>

      {/* Report Tabs */}
      <Tabs defaultValue="monthly-summary" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="monthly-summary">Monthly Summary</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Detailed</TabsTrigger>
          <TabsTrigger value="yearly">Yearly</TabsTrigger>
          <TabsTrigger value="fy">Financial Year</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        {/* Monthly Summary Report */}
        <TabsContent value="monthly-summary">
          <div className="flex flex-wrap gap-4 items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Input type="month" value={summaryMonth} onChange={e => setSummaryMonth(e.target.value)} className="w-auto" />
              <div className="flex items-center space-x-2 border rounded-md px-3 py-2 liquid-glass-card border-none shadow-none">
                <input
                  type="checkbox"
                  id="only-paid"
                  checked={summaryOnlyPaid}
                  onChange={e => setSummaryOnlyPaid(e.target.checked)}
                  className="rounded border-gray-300 text-primary shadow-sm focus:border-primary focus:ring focus:ring-primary focus:ring-opacity-50"
                />
                <label htmlFor="only-paid" className="text-sm font-medium leading-none cursor-pointer">
                  Include Only Paid/Approved
                </label>
              </div>
            </div>

            {(summaryData.records.length > 0) && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={exportSummaryPDF} className="gap-1">
                  <Download className="h-3.5 w-3.5" /> PDF Summary
                </Button>
                <Button variant="outline" size="sm" onClick={exportSummaryExcel} className="gap-1">
                  <Download className="h-3.5 w-3.5" /> Excel Summary
                </Button>
              </div>
            )}
          </div>

          {summaryData.records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center stat-card border-dashed border-2 border-border/50">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <FileBarChart className="h-8 w-8 text-primary opacity-80" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">No Payroll Data Found</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-6">There are no generated payroll records for {summaryMonth} matching the current filters. Generate payroll in the Payroll tab first.</p>
              <Button onClick={() => window.location.href = '/payroll'} className="rounded-full px-6">
                Go to Payroll
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Top Level Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                <div className="stat-card border-primary border-l-4">
                  <p className="text-sm text-primary font-medium">Net Salary Spent</p>
                  <p className="text-3xl font-semibold text-primary mt-2">₹{summaryData.totals.net.toLocaleString()}</p>
                </div>
                <div className="stat-card">
                  <p className="text-sm text-muted-foreground font-medium">Gross Salary</p>
                  <p className="text-3xl font-semibold text-foreground mt-2">₹{summaryData.totals.gross.toLocaleString()}</p>
                </div>
                <div className="stat-card border-destructive border-l-4">
                  <p className="text-sm text-destructive font-medium">Total PF Collected</p>
                  <p className="text-3xl font-semibold text-destructive mt-2">₹{summaryData.totals.pf.toLocaleString()}</p>
                </div>
                <div className="stat-card">
                  <p className="text-sm text-muted-foreground font-medium">Other Deductions</p>
                  <p className="text-3xl font-semibold text-foreground mt-2">₹{(summaryData.totals.deductions - summaryData.totals.pf).toLocaleString()}</p>
                </div>
                <div className="stat-card flex flex-col justify-center">
                  <p className="text-base font-medium text-[#34a853]">{summaryData.counts.paid} Paid</p>
                  <p className="text-base font-medium text-warning mt-1">{summaryData.counts.pending} Pending</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Department Breakdown */}
                <div className="stat-card">
                  <h3 className="text-base font-medium text-foreground mb-4">Department Cost Breakdown</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground font-medium">
                          <th className="text-left py-3">Department</th>
                          <th className="text-right py-3">Net Salary Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summaryData.deptDistribution.map(d => (
                          <tr key={d.name} className="border-b border-border/40 last:border-0">
                            <td className="py-3 text-foreground">{d.name}</td>
                            <td className="py-3 text-right font-medium text-foreground">₹{d.value.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-semibold text-primary">
                          <td className="py-3">Total</td>
                          <td className="py-3 text-right">₹{summaryData.totals.net.toLocaleString()}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Attendance Summary */}
                <div className="stat-card">
                  <h3 className="text-base font-medium text-foreground mb-4">Paid Attendance Summary</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-border">
                      <p className="text-sm text-muted-foreground font-medium">Total Working Days</p>
                      <p className="text-3xl font-semibold text-foreground mt-2">{summaryData.attendanceStats.workingDays}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-border">
                      <p className="text-sm text-[#34a853] font-medium">Total Present Days</p>
                      <p className="text-3xl font-semibold text-[#34a853] mt-2">{summaryData.attendanceStats.presentDays}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-border">
                      <p className="text-sm text-warning font-medium">Total Half Days</p>
                      <p className="text-3xl font-semibold text-warning mt-2">{summaryData.attendanceStats.halfDays}</p>
                    </div>
                    <div className="p-4 rounded-xl border border-border">
                      <p className="text-sm text-destructive font-medium">Absent / LOP Days</p>
                      <p className="text-3xl font-semibold text-destructive mt-2">{summaryData.attendanceStats.absentDays}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Monthly Detailed Report */}
        <TabsContent value="monthly">
          <div className="flex flex-wrap gap-3 items-center mb-6">
            <Input type="month" value={reportMonth} onChange={e => setReportMonth(e.target.value)} className="w-auto" />
            {monthlyData.length > 0 && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => exportPDF(monthlyData, 'Monthly Report', reportMonth)} className="gap-1">
                  <Download className="h-3.5 w-3.5" /> PDF
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportExcel(monthlyData, `Monthly_Report_${reportMonth}`)} className="gap-1">
                  <Download className="h-3.5 w-3.5" /> Excel
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportCSV(monthlyData, `Monthly_Report_${reportMonth}`)} className="gap-1">
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
              </div>
            )}
          </div>

          {monthlyData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center stat-card border-dashed border-2 border-border/50">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <FileBarChart className="h-8 w-8 text-primary opacity-80" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">No Payroll Data Found</h3>
              <p className="text-sm text-muted-foreground max-w-sm">There is no paid payroll data for {reportMonth}.</p>
            </div>
          ) : (
            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">Employee</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">Department</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground">Basic</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground">Gross</th>
                      <th className="text-right px-4 py-3 font-medium text-red-500 font-semibold">PF ({pfPercent}%)</th>
                      <th className="text-right px-4 py-3 font-medium text-muted-foreground">Net</th>
                      <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyData.map((r, i) => (
                      <tr key={i} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 font-medium text-foreground">{r.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{r.department}</td>
                        <td className="px-4 py-3 text-right text-foreground">₹{r.basic.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-foreground">₹{r.gross.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-red-500 font-semibold">₹{r.pf.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right font-semibold text-foreground">₹{r.net.toLocaleString()}</td>
                        <td className="px-4 py-3 capitalize text-muted-foreground">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Yearly Report */}
        <TabsContent value="yearly">
          <div className="flex flex-wrap gap-3 items-center justify-between mb-6">
            <Select value={reportYear} onValueChange={setReportYear}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Year" /></SelectTrigger>
              <SelectContent>
                {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={exportYearlyPDF} className="gap-1">
                <Download className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button variant="outline" size="sm" onClick={exportYearlyExcel} className="gap-1">
                <Download className="h-3.5 w-3.5" /> Excel
              </Button>
              <Button variant="outline" size="sm" onClick={exportYearlyCSV} className="gap-1">
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>
          <div className="stat-card mb-6">
            <h3 className="text-base font-medium text-foreground mb-6">Month-wise Salary Spending — {reportYear}</h3>
            <div className="min-h-[300px]" style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="99%" height="100%">
                <BarChart data={yearlyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5f6368' }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fontSize: 12, fill: '#5f6368' }} axisLine={false} tickLine={false} dx={-10} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip cursor={{ fill: '#f1f3f4' }} contentStyle={{ background: '#ffffff', border: 'none', borderRadius: 8, fontSize: 12, boxShadow: '0 1px 3px 0 rgba(60,64,67,0.3), 0 4px 8px 3px rgba(60,64,67,0.15)' }} formatter={(v: number) => `₹${v.toLocaleString()}`} />
                  <Bar dataKey="total" fill="#1a73e8" radius={[4, 4, 0, 0]} name="Net Salary" maxBarSize={50} />
                  <Bar dataKey="pf" fill="#ea4335" radius={[4, 4, 0, 0]} name="PF Deduction" maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>

        {/* Financial Year Report */}
        <TabsContent value="fy">
          <div className="flex flex-wrap gap-3 items-center justify-between mb-6">
            <Select value={reportFY} onValueChange={setReportFY}>
              <SelectTrigger className="w-40"><SelectValue placeholder="FY" /></SelectTrigger>
              <SelectContent>
                {allFYs.map(fy => <SelectItem key={fy} value={fy}>FY {fy}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={exportFYPDF} className="gap-1">
                <Download className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button variant="outline" size="sm" onClick={exportFYExcel} className="gap-1">
                <Download className="h-3.5 w-3.5" /> Excel
              </Button>
              <Button variant="outline" size="sm" onClick={exportFYCSV} className="gap-1">
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
            <div className="stat-card">
              <p className="text-sm font-medium text-muted-foreground">FY Gross</p>
              <p className="text-3xl font-semibold text-foreground mt-2">₹{fyTotal.gross.toLocaleString()}</p>
            </div>
            <div className="stat-card">
              <p className="text-sm font-medium text-destructive">FY PF Deduction</p>
              <p className="text-3xl font-semibold text-destructive mt-2">₹{fyTotal.pf.toLocaleString()}</p>
            </div>
            <div className="stat-card">
              <p className="text-sm font-medium text-muted-foreground">FY Net Paid</p>
              <p className="text-3xl font-semibold text-foreground mt-2">₹{fyTotal.net.toLocaleString()}</p>
            </div>
          </div>

          <div className="stat-card">
            <h3 className="text-base font-medium text-foreground mb-6">Monthly Breakdown — FY {reportFY}</h3>
            <div className="min-h-[300px]" style={{ width: '100%', height: 300 }}>
              <ResponsiveContainer width="99%" height="100%">
                <BarChart data={fyData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5f6368' }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fontSize: 12, fill: '#5f6368' }} axisLine={false} tickLine={false} dx={-10} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip cursor={{ fill: '#f1f3f4' }} contentStyle={{ background: '#ffffff', border: 'none', borderRadius: 8, fontSize: 12, boxShadow: '0 1px 3px 0 rgba(60,64,67,0.3), 0 4px 8px 3px rgba(60,64,67,0.15)' }} formatter={(v: number) => `₹${v.toLocaleString()}`} />
                  <Bar dataKey="total" fill="#1a73e8" radius={[4, 4, 0, 0]} name="Net Salary" maxBarSize={50} />
                  <Bar dataKey="pf" fill="#ea4335" radius={[4, 4, 0, 0]} name="PF Deduction" maxBarSize={50} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>

        {/* Overview */}
        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">Department Distribution</h3>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer width="99%" height="100%">
                  <PieChart>
                    <Pie data={deptDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                      {deptDistribution.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="stat-card">
              <h3 className="text-sm font-semibold text-foreground mb-4">Payroll Trend (Calendar Year {reportYear})</h3>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer width="99%" height="100%">
                  <BarChart data={yearlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} formatter={(v: number) => `₹${v.toLocaleString()}`} />
                    <Bar dataKey="total" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} name="Total Payroll" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Reports;
