import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PayrollRecord, Employee } from '@/types';

export function generatePayslipPdf(record: PayrollRecord, employee: Employee, month: string) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('PayrollPro', 14, 18);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Hotel HR Management System', 14, 26);
  doc.text('123 Business Park, Mumbai, India', 14, 33);

  // Month/Year badge + Financial Year
  const [year, m] = month.split('-');
  const monthName = new Date(+year, +m - 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`SALARY SLIP — ${monthName}`, pageWidth - 14, 18, { align: 'right' });
  if (record.financialYear) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Financial Year: ${record.financialYear}`, pageWidth - 14, 26, { align: 'right' });
  }

  // Employee details
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Employee Details', 14, 52);
  doc.setDrawColor(200, 200, 200);
  doc.line(14, 54, pageWidth - 14, 54);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const empDetails = [
    ['Employee ID', employee.employeeId, 'Department', employee.department],
    ['Name', employee.fullName, 'Designation', employee.role],
    ['Email', employee.email, 'Joining Date', employee.joiningDate],
    ['PAN', employee.panNumber || '-', 'UAN', employee.uanNumber || '-'],
  ];

  let y = 60;
  empDetails.forEach(row => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(row[0] + ':', 14, y);
    doc.text(row[2] + ':', pageWidth / 2 + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(row[1], 55, y);
    doc.text(row[3], pageWidth / 2 + 50, y);
    y += 7;
  });

  // Salary breakdown table
  y += 5;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Salary Breakdown', 14, y);
  y += 3;

  const bodyRows: any[] = [
    ['Basic Salary', `₹${(record.basicSalary || 0).toLocaleString()}`],
    ['HRA', `₹${(record.hra || 0).toLocaleString()}`],
    ['Allowances', `₹${(record.allowances || 0).toLocaleString()}`],
    [{ content: 'Gross Salary', styles: { fontStyle: 'bold' } }, { content: `₹${(record.grossSalary || 0).toLocaleString()}`, styles: { fontStyle: 'bold' } }],
    [{ content: 'PF Deduction (12%)', styles: { textColor: [239, 68, 68], fontStyle: 'bold' } }, { content: `- ₹${(record.pfDeduction || 0).toLocaleString()}`, styles: { textColor: [239, 68, 68], fontStyle: 'bold' } }],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Component', 'Amount (₹)']],
    body: bodyRows,
    foot: [[
      { content: 'Net Salary', styles: { fontStyle: 'bold', fontSize: 11 } },
      { content: `₹${(record.netSalary || 0).toLocaleString()}`, styles: { fontStyle: 'bold', fontSize: 11 } },
    ]],
    theme: 'striped',
    headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
    footStyles: { fillColor: [20, 184, 166], textColor: [255, 255, 255], fontSize: 10 },
    styles: { fontSize: 9, cellPadding: 4 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 14, right: 14 },
  });

  // Attendance summary
  const tableEndY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Working Days: ${record.workingDays}  |  Present: ${record.presentDays}  |  Half Days: ${record.halfDays}  |  Absent: ${record.absentDays}`, 14, tableEndY);

  // Authorized signature
  const sigY = tableEndY + 30;
  doc.setDrawColor(200, 200, 200);
  doc.line(pageWidth - 80, sigY, pageWidth - 14, sigY);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Signatory', pageWidth - 47, sigY + 6, { align: 'center' });

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 10;
  doc.setFontSize(7);
  doc.text(`Generated on ${new Date().toLocaleString()}  |  This is a computer-generated document.`, 14, footerY);

  doc.save(`Payslip_${employee.employeeId}_${month}.pdf`);
}
