import React, { useState, useMemo } from 'react';
import { getEmployees, getPayroll, getPayrollRuns, getPayrollRunForMonth, generatePayroll, submitPayroll, holdPayroll, removeHoldPayroll, approvePayroll, adjustPayslip, getFinanceSettings } from '@/lib/store';
import { PayrollRecord, PayrollStatus, DEPARTMENTS } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/contexts/PermissionsContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Calculator, FileText, Download, Send, PauseCircle, PlayCircle, CheckCircle, Lock, AlertTriangle, Pencil, Search, Users, Wallet } from 'lucide-react';
import { generatePayslipPdf } from '@/lib/payslipPdf';
import { TransactionPinModal } from '@/components/TransactionPinModal';
import { TransactionPinRequiredModal } from '@/components/TransactionPinRequiredModal';
import { getSecuritySettings } from '@/lib/store';

const STATUS_CONFIG: Record<PayrollStatus, { label: string; color: string; icon: React.ElementType }> = {
  draft: { label: 'Draft', color: 'bg-muted text-muted-foreground', icon: FileText },
  pending_verification: { label: 'Pending Verification', color: 'bg-warning/10 text-warning border-warning/20', icon: AlertTriangle },
  hold: { label: 'On Hold', color: 'bg-destructive/10 text-destructive border-destructive/20', icon: PauseCircle },
  approved: { label: 'Approved', color: 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]', icon: CheckCircle },
};

const Payroll = () => {
  const { user } = useAuth();
  const employees = useMemo(() => getEmployees(), []);
  const [payrollData, setPayrollData] = useState(getPayroll);
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);
  const [holdDialogOpen, setHoldDialogOpen] = useState<boolean | string>(false);
  const [holdReason, setHoldReason] = useState('');
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<PayrollRecord | null>(null);
  const [adjustForm, setAdjustForm] = useState({ basicSalary: 0, hra: 0, allowances: 0 });
  const [selectedPendingMonth, setSelectedPendingMonth] = useState<any | null>(null);
  const [, forceUpdate] = useState(0);

  // Manage tab state
  const [manageMonth, setManageMonth] = useState(new Date().toISOString().slice(0, 7));
  const [manageViewMode, setManageViewMode] = useState<'summary' | 'employee'>('summary');

  // Filter state for paid salaries
  const [filterMonth, setFilterMonth] = useState('');
  const [filterFY, setFilterFY] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterSearch, setFilterSearch] = useState('');

  // Security/TP Modal state
  const [tpRequiredOpen, setTpRequiredOpen] = useState(false);
  const [tpModalOpen, setTpModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [tpActionName, setTpActionName] = useState('');

  const { hasPermission } = usePermissions();
  const canViewPayroll = hasPermission('payroll.view');
  const canCreatePayroll = hasPermission('payroll.create');
  const canProcessPayroll = hasPermission('payroll.process');
  const settings = useMemo(() => getFinanceSettings(), []);
  const pfPercent = settings.pfPercentage || 12;

  // Paid salaries (Tab 1)
  const paidRecords = useMemo(() => {
    let records = payrollData.filter(p => p.paymentStatus === 'paid');
    if (filterMonth) records = records.filter(p => p.month === filterMonth);
    if (filterFY) records = records.filter(p => p.financialYear === filterFY);
    if (filterDept) {
      const deptEmpIds = employees.filter(e => e.department === filterDept).map(e => e.id);
      records = records.filter(p => deptEmpIds.includes(p.employeeId));
    }
    if (filterSearch) {
      const s = filterSearch.toLowerCase();
      records = records.filter(p => {
        const emp = employees.find(e => e.id === p.employeeId);
        return emp?.fullName.toLowerCase().includes(s) || emp?.employeeId.toLowerCase().includes(s);
      });
    }
    return records.sort((a, b) => (b.paymentDate || b.paidAt || '').localeCompare(a.paymentDate || a.paidAt || ''));
  }, [payrollData, filterMonth, filterFY, filterDept, filterSearch, employees]);

  // Unique financial years for filter
  const allFYs = useMemo(() => {
    const fys = new Set(payrollData.filter(p => p.financialYear).map(p => p.financialYear));
    return Array.from(fys).sort().reverse();
  }, [payrollData]);

  // Pending Approval (Tab 3)
  const pendingApprovalRecords = useMemo(() => {
    return payrollData.filter(p => p.status !== 'draft' && p.paymentStatus !== 'paid');
  }, [payrollData]);

  const pendingApprovalByMonth = useMemo(() => {
    const grouped = pendingApprovalRecords.reduce((acc, curr) => {
      if (!acc[curr.month]) {
        acc[curr.month] = {
          month: curr.month,
          totalEmployees: 0,
          totalNetSalary: 0,
          status: curr.status,
          records: []
        };
      }
      acc[curr.month].totalEmployees += 1;
      acc[curr.month].totalNetSalary += curr.netSalary;
      if (curr.status === 'pending_verification') acc[curr.month].status = 'pending_verification';
      if (curr.status === 'hold') acc[curr.month].status = 'hold';

      acc[curr.month].records.push(curr);
      return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped).sort((a: any, b: any) => b.month.localeCompare(a.month));
  }, [pendingApprovalRecords]);

  // Manage tab data
  const manageRecords = useMemo(() => payrollData.filter(p => p.month === manageMonth), [payrollData, manageMonth]);
  const totalPayroll = manageRecords.reduce((s, p) => s + p.netSalary, 0);
  const payrollRun = useMemo(() => getPayrollRunForMonth(manageMonth), [manageMonth, payrollData]);
  const currentStatus: PayrollStatus = payrollRun?.status || 'draft';
  const isLocked = currentStatus === 'approved';

  const executeWithTpCheck = (actionName: string, actionFn: () => void, forcePrompt: boolean = false) => {
    const { tpEnabled } = getSecuritySettings(user?.role || 'hr');
    if (!tpEnabled) {
      setTpRequiredOpen(true);
      return;
    }

    if (!forcePrompt) {
      const verifiedUntil = localStorage.getItem(`hr_tp_verified_until_${user?.role || 'hr'}`);
      if (verifiedUntil && Date.now() < parseInt(verifiedUntil, 10)) {
        actionFn();
        return;
      }
    }

    setPendingAction(() => actionFn);
    setTpActionName(actionName);
    setTpModalOpen(true);
  };

  const onTpSuccess = () => {
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  };

  const handleGenerate = () => {
    executeWithTpCheck('Generate Payroll', () => {
      if (!user) return;
      const updated = generatePayroll(manageMonth, user.name);
      setPayrollData(updated);
      toast({ title: 'Payroll generated', description: `Draft created for ${manageMonth}` });
    });
  };

  const handleSubmit = () => {
    executeWithTpCheck('Submit Payroll', () => {
      if (submitPayroll(manageMonth, user?.name || '')) {
        setPayrollData(getPayroll());
        forceUpdate(n => n + 1);
        toast({ title: 'Payroll submitted', description: 'Sent for UFC verification' });
      }
    });
  };

  const handleHold = (monthStr: string = manageMonth) => {
    if (!holdReason.trim()) {
      toast({ title: 'Reason required', description: 'Please provide a reason for hold', variant: 'destructive' });
      return;
    }
    executeWithTpCheck('Hold Payroll', () => {
      if (holdPayroll(monthStr, user?.name || '', holdReason)) {
        setPayrollData(getPayroll());
        forceUpdate(n => n + 1);
        setHoldDialogOpen(false);
        setHoldReason('');
        toast({ title: 'Payroll on hold' });
      }
    }, true);
  };

  const handleRemoveHold = (monthStr: string = manageMonth) => {
    executeWithTpCheck('Remove Hold', () => {
      if (removeHoldPayroll(monthStr)) {
        setPayrollData(getPayroll());
        forceUpdate(n => n + 1);
        toast({ title: 'Hold removed' });
      }
    });
  };

  const handleApprove = (monthStr: string = manageMonth) => {
    executeWithTpCheck('Approve Payroll', () => {
      if (approvePayroll(monthStr, user?.name || '')) {
        setPayrollData(getPayroll());
        forceUpdate(n => n + 1);
        toast({ title: 'Payroll approved', description: 'Payroll approved and marked as paid' });
      }
    }, true);
  };

  const openAdjust = (rec: PayrollRecord) => {
    setAdjustTarget(rec);
    setAdjustForm({ basicSalary: rec.basicSalary, hra: rec.hra, allowances: rec.allowances });
    setAdjustDialogOpen(true);
  };

  const handleAdjust = () => {
    if (!adjustTarget) return;
    executeWithTpCheck('Adjust Payslip', () => {
      const updated = adjustPayslip(adjustTarget.id, adjustForm);
      setPayrollData(updated);
      setAdjustDialogOpen(false);
      toast({ title: 'Payslip adjusted' });
    });
  };

  const handleDownloadPayslip = (rec: PayrollRecord) => {
    const emp = employees.find(e => e.id === rec.employeeId);
    if (!emp) return;
    generatePayslipPdf(rec, emp, rec.month);
  };

  const getEmployeeName = (empId: string) => employees.find(e => e.id === empId)?.fullName || 'Unknown';
  const getEmployeeDept = (empId: string) => employees.find(e => e.id === empId)?.department || '-';
  const getEmployeeCode = (empId: string) => employees.find(e => e.id === empId)?.employeeId || '-';

  const statusConf = STATUS_CONFIG[currentStatus];
  const StatusIcon = statusConf.icon;

  const adjustPfDeduction = useMemo(() => {
    if (!adjustTarget) return 0;
    return Math.round(adjustForm.basicSalary * (pfPercent / 100));
  }, [adjustForm.basicSalary, pfPercent, adjustTarget]);

  return (
    <div className="animate-fade-in">
      <div className="page-header mb-6">
        <h1 className="page-title text-[28px] font-semibold">Payroll</h1>
        <p className="page-subtitle text-base">Manage salary generation, verification and payment history</p>
      </div>

      <Tabs defaultValue="paid" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="paid">Paid Salaries</TabsTrigger>
          <TabsTrigger value="manage">{canCreatePayroll ? 'Create & Manage' : 'Verify'}</TabsTrigger>
          <TabsTrigger value="pending" className="gap-2">
            Pending Approval
            {pendingApprovalByMonth.length > 0 && (
              <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full text-xs font-bold ml-1">
                {pendingApprovalByMonth.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Paid Salaries */}
        <TabsContent value="paid">
          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative shadow-sm rounded-full liquid-glass-card border-none shadow-none">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search employee..."
                value={filterSearch}
                onChange={e => setFilterSearch(e.target.value)}
                className="pl-10 w-56 rounded-full border-border bg-transparent focus-visible:ring-1 focus-visible:ring-primary"
              />
            </div>
            <Input
              type="month"
              value={filterMonth}
              onChange={e => setFilterMonth(e.target.value)}
              className="w-auto"
              placeholder="Month"
            />
            <Select value={filterFY} onValueChange={v => setFilterFY(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Financial Year" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All FY</SelectItem>
                {allFYs.map(fy => <SelectItem key={fy} value={fy}>FY {fy}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterDept} onValueChange={v => setFilterDept(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {paidRecords.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-40" />
              <p className="text-lg font-medium">No salary payments have been completed yet.</p>
            </div>
          ) : (
            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Employee</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">Department</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Month</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden lg:table-cell">FY</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">Gross</th>
                      <th className="text-right px-5 py-4 font-medium text-destructive font-semibold">PF ({pfPercent}%)</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Net Salary</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden lg:table-cell">Payment Date</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Status</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paidRecords.map(rec => (
                      <tr key={rec.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3 font-medium text-foreground">{getEmployeeName(rec.employeeId)}</td>
                        <td className="px-5 py-3 text-muted-foreground hidden md:table-cell">{getEmployeeDept(rec.employeeId)}</td>
                        <td className="px-5 py-3 text-foreground">{rec.month}</td>
                        <td className="px-5 py-3 text-muted-foreground hidden lg:table-cell">{rec.financialYear || '-'}</td>
                        <td className="px-5 py-3 text-right text-muted-foreground hidden md:table-cell">₹{(rec.grossSalary || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-right text-destructive font-semibold">₹{(rec.pfDeduction || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-right font-semibold text-foreground">₹{(rec.netSalary || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-muted-foreground hidden lg:table-cell">
                          {rec.paymentDate ? new Date(rec.paymentDate).toLocaleDateString() : '-'}
                        </td>
                        <td className="px-5 py-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border bg-[#e6f4ea] text-[#137333] border-[#ceead6]">Paid</span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex gap-1 justify-end">
                            <button onClick={() => setSelectedPayslip(rec)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="View">
                              <FileText className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDownloadPayslip(rec)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Download PDF">
                              <Download className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Create & Manage / Verify */}
        <TabsContent value="manage">
          <div className="flex flex-wrap gap-4 items-center justify-between mb-6">
            <div className="flex flex-wrap gap-4 items-center">
              <Input type="month" value={manageMonth} onChange={e => setManageMonth(e.target.value)} className="w-auto" />
              <div className="flex flex-wrap gap-2">
                {canCreatePayroll && !isLocked && manageRecords.length === 0 && (
                  <Button onClick={handleGenerate} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full px-6 shadow-md">
                    <Calculator className="h-4 w-4" /> Generate Payroll
                  </Button>
                )}
                {canCreatePayroll && currentStatus === 'draft' && manageRecords.length > 0 && (
                  <>
                    <Button onClick={handleGenerate} variant="outline" className="gap-2 rounded-full px-6 text-primary border-primary hover:bg-primary/10">
                      <Calculator className="h-4 w-4" /> Regenerate
                    </Button>
                    <Button onClick={handleSubmit} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full px-6 shadow-md">
                      <Send className="h-4 w-4" /> Submit for Verification
                    </Button>
                  </>
                )}
                {canProcessPayroll && (currentStatus === 'pending_verification' || currentStatus === 'hold') && (
                  <>
                    {currentStatus === 'pending_verification' && (
                      <Button onClick={() => setHoldDialogOpen(manageMonth as any)} variant="outline" className="gap-2 border-destructive/30 text-destructive rounded-full px-6 hover:bg-destructive/10">
                        <PauseCircle className="h-4 w-4" /> Hold
                      </Button>
                    )}
                    {currentStatus === 'hold' && (
                      <Button onClick={() => handleRemoveHold(manageMonth)} variant="outline" className="gap-2 text-foreground rounded-full px-6">
                        <PlayCircle className="h-4 w-4" /> Remove Hold
                      </Button>
                    )}
                    <Button onClick={() => handleApprove(manageMonth)} className="gap-2 bg-[#188038] hover:bg-[#137333] text-white rounded-full px-6 shadow-md">
                      <CheckCircle className="h-4 w-4" /> Approve
                    </Button>
                  </>
                )}
              </div>
            </div>

            {manageRecords.length > 0 && (
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className={`gap-1.5 py-1.5 px-3 text-xs font-semibold ${statusConf.color}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {statusConf.label}
                  </Badge>
                  {isLocked && (
                    <Badge variant="outline" className="gap-1 py-1.5 px-3 text-xs bg-muted">
                      <Lock className="h-3 w-3" /> Read-only
                    </Badge>
                  )}
                </div>

                <div className="bg-muted p-1 rounded-lg flex gap-1">
                  <button
                    onClick={() => setManageViewMode('summary')}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${manageViewMode === 'summary' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Summary View
                  </button>
                  <button
                    onClick={() => setManageViewMode('employee')}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${manageViewMode === 'employee' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Employee View
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Hold reason banner */}
          {currentStatus === 'hold' && payrollRun?.holdReason && (
            <div className="mb-4 p-4 rounded-lg bg-destructive/5 border border-destructive/20 flex items-start gap-3">
              <PauseCircle className="h-5 w-5 text-destructive mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-destructive">Payroll On Hold</p>
                <p className="text-sm text-muted-foreground mt-1">Reason: {payrollRun.holdReason}</p>
                <p className="text-xs text-muted-foreground mt-1">Held by {payrollRun.heldBy} on {new Date(payrollRun.heldAt || '').toLocaleString()}</p>
              </div>
            </div>
          )}

          {/* Approved banner */}
          {isLocked && payrollRun && (
            <div className="mb-4 p-4 rounded-lg bg-success/5 border border-success/20 flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-success mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-success">Payroll Approved & Paid</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Approved by {payrollRun.approvedBy} on {new Date(payrollRun.approvedAt || '').toLocaleString()}
                </p>
              </div>
            </div>
          )}

          {manageRecords.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Calculator className="h-12 w-12 mx-auto mb-4 opacity-40" />
              <p className="text-lg font-medium">No payroll data for {manageMonth}</p>
              {canCreatePayroll && <p className="text-sm mt-1">Click "Generate Payroll" to calculate salaries</p>}
              {!canCreatePayroll && canProcessPayroll && <p className="text-sm mt-1">HR needs to generate payroll first</p>}
            </div>
          ) : manageViewMode === 'summary' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-fade-in">
              <div className="stat-card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Users className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-medium text-muted-foreground">Total Employees</h3>
                </div>
                <p className="text-3xl font-bold font-semibold">{manageRecords.length}</p>
              </div>
              <div className="stat-card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-muted text-muted-foreground">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-medium text-muted-foreground">Total Gross Salary</h3>
                </div>
                <p className="text-3xl font-bold font-semibold">₹{manageRecords.reduce((s, r) => s + (r.grossSalary || 0), 0).toLocaleString()}</p>
              </div>
              <div className="stat-card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
                    <Calculator className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-medium text-muted-foreground">Total PF Deduction</h3>
                </div>
                <p className="text-3xl font-bold font-semibold text-destructive">₹{manageRecords.reduce((s, r) => s + (r.pfDeduction || 0), 0).toLocaleString()}</p>
              </div>
              <div className="stat-card border-primary/30 bg-primary/5">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-primary text-white">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-medium text-foreground">Total Net Salary</h3>
                </div>
                <p className="text-3xl font-bold font-semibold text-primary">₹{totalPayroll.toLocaleString()}</p>
              </div>
            </div>
          ) : (
            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">ID</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Employee</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">HRA</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">Gross</th>
                      <th className="text-right px-5 py-4 font-medium text-destructive font-semibold">PF ({pfPercent}%)</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Net Salary</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manageRecords.map(rec => (
                      <tr key={rec.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{getEmployeeCode(rec.employeeId)}</td>
                        <td className="px-5 py-3 font-medium text-foreground">{getEmployeeName(rec.employeeId)}</td>
                        <td className="px-5 py-3 text-right text-muted-foreground hidden md:table-cell">₹{(rec.hra || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-right text-muted-foreground hidden md:table-cell">₹{(rec.grossSalary || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-right text-destructive font-semibold">₹{(rec.pfDeduction || 0).toLocaleString()}</td>
                        <td className="px-5 py-3 text-right font-semibold text-foreground">₹{(rec.netSalary || 0).toLocaleString()}</td>
                        <td className="px-5 py-3">
                          <div className="flex gap-1 justify-end">
                            <button onClick={() => setSelectedPayslip(rec)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="View payslip">
                              <FileText className="h-4 w-4" />
                            </button>

                            {isLocked && (
                              <button onClick={() => handleDownloadPayslip(rec)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Download PDF">
                                <Download className="h-4 w-4" />
                              </button>
                            )}
                            {canProcessPayroll && (currentStatus === 'pending_verification' || currentStatus === 'hold') && (
                              <button onClick={() => openAdjust(rec)} className="p-2 rounded-full hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Adjust">
                                <Calculator className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Pending Approval */}
        <TabsContent value="pending">
          {pendingApprovalByMonth.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-40" />
              <p className="text-lg font-medium">No salaries pending approval.</p>
            </div>
          ) : (
            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Month</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Total Employees</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Total Net Salary</th>
                      <th className="text-left px-5 py-4 font-medium text-muted-foreground">Status</th>
                      <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApprovalByMonth.map((group: any) => {
                      const statusConf = STATUS_CONFIG[group.status as PayrollStatus];
                      const StatusIcon = statusConf?.icon || FileText;
                      return (
                        <tr key={group.month} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                          <td className="px-5 py-3 font-medium text-foreground">{group.month}</td>
                          <td className="px-5 py-3 text-foreground">{group.totalEmployees}</td>
                          <td className="px-5 py-3 text-right font-semibold text-foreground">₹{group.totalNetSalary.toLocaleString()}</td>
                          <td className="px-5 py-3">
                            <Badge variant="outline" className={`gap-1.5 py-1 px-2.5 text-xs font-semibold ${statusConf?.color || 'bg-muted text-foreground'}`}>
                              <StatusIcon className="h-3.5 w-3.5" />
                              {statusConf?.label || group.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex gap-2 justify-end">
                              {canProcessPayroll && group.status === 'pending_verification' && (
                                <button onClick={() => setHoldDialogOpen(group.month as any)} className="px-3 py-1.5 text-xs font-medium rounded-full border border-destructive/30 text-destructive hover:bg-destructive/10 flex items-center gap-1 transition-colors" title="Hold Payroll">
                                  <PauseCircle className="h-3.5 w-3.5" /> Hold
                                </button>
                              )}
                              {canProcessPayroll && group.status === 'hold' && (
                                <button onClick={() => handleRemoveHold(group.month)} className="px-3 py-1.5 text-xs font-medium rounded-full border border-border text-foreground hover:bg-muted flex items-center gap-1 transition-colors" title="Remove Hold">
                                  <PlayCircle className="h-3.5 w-3.5" /> Remove Hold
                                </button>
                              )}
                              {canProcessPayroll && (
                                <button onClick={() => handleApprove(group.month)} className="px-3 py-1.5 text-xs font-medium rounded-full bg-[#188038] text-white hover:bg-[#137333] flex items-center gap-1 transition-colors shadow-sm" title="Approve Payroll">
                                  <CheckCircle className="h-3.5 w-3.5" /> Approve
                                </button>
                              )}
                              <button onClick={() => setSelectedPendingMonth(group)} className="px-3 py-1.5 text-xs font-medium rounded-full border border-border text-muted-foreground hover:text-primary hover:border-primary/30 flex items-center gap-1 transition-colors" title="View details">
                                <FileText className="h-3.5 w-3.5" /> Details
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Payslip Dialog */}
      <Dialog open={!!selectedPayslip} onOpenChange={() => setSelectedPayslip(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Payslip — {selectedPayslip?.month} {selectedPayslip?.financialYear ? `(FY ${selectedPayslip.financialYear})` : ''}</DialogTitle>
          </DialogHeader>
          {selectedPayslip && (
            <div className="mt-4 space-y-4">
              <div className="text-center border-b border-border pb-4">
                <h3 className="font-bold text-lg text-foreground">{getEmployeeName(selectedPayslip.employeeId)}</h3>
                <p className="text-sm text-muted-foreground">{getEmployeeCode(selectedPayslip.employeeId)}</p>
              </div>
              <div className="space-y-2 text-sm">
                {[
                  ['Basic Salary', selectedPayslip.basicSalary || 0],
                  ['HRA', selectedPayslip.hra || 0],
                  ['Allowances', selectedPayslip.allowances || 0],
                  ['Gross Salary', selectedPayslip.grossSalary || 0],
                ].map(([label, val]) => (
                  <div key={String(label)} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="text-foreground">₹{(val as number).toLocaleString()}</span>
                  </div>
                ))}
                <div className="border-t border-border pt-2 mt-2">
                  <div className="flex justify-between">
                    <span className="text-red-500 font-semibold">PF Deduction ({pfPercent}%)</span>
                    <span className="text-red-500 font-semibold">-₹{(selectedPayslip.pfDeduction || 0).toLocaleString()}</span>
                  </div>
                </div>
                <div className="border-t border-border pt-2 mt-2">
                  <div className="flex justify-between text-base font-bold">
                    <span className="text-foreground">Net Salary</span>
                    <span className="text-accent">₹{selectedPayslip.netSalary.toLocaleString()}</span>
                  </div>
                </div>
                <div className="border-t border-border pt-2 mt-2 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>Working Days</span><span>{selectedPayslip.workingDays}</span></div>
                  <div className="flex justify-between"><span>Present</span><span>{selectedPayslip.presentDays}</span></div>
                  <div className="flex justify-between"><span>Half Days</span><span>{selectedPayslip.halfDays}</span></div>
                  <div className="flex justify-between"><span>Absent</span><span>{selectedPayslip.absentDays}</span></div>
                </div>
              </div>
              {selectedPayslip.paymentStatus === 'paid' && (
                <Button onClick={() => handleDownloadPayslip(selectedPayslip)} className="w-full gap-2 mt-4">
                  <Download className="h-4 w-4" /> Download PDF
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Hold Dialog */}
      <Dialog open={!!holdDialogOpen} onOpenChange={(open) => !open && setHoldDialogOpen(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hold Payroll</DialogTitle>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label>Reason for hold *</Label>
              <textarea
                value={holdReason}
                onChange={e => setHoldReason(e.target.value)}
                placeholder="Provide reason for putting payroll on hold..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px] focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setHoldDialogOpen(false)}>Cancel</Button>
              <Button variant="destructive" onClick={() => handleHold(typeof holdDialogOpen === 'string' ? holdDialogOpen : manageMonth)}>Confirm Hold</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Dialog */}
      <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Payslip — {adjustTarget ? getEmployeeName(adjustTarget.employeeId) : ''}</DialogTitle>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <Label>Basic Salary (₹)</Label>
              <Input type="number" value={adjustForm.basicSalary} onChange={e => setAdjustForm({ ...adjustForm, basicSalary: +e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>HRA (₹)</Label>
              <Input type="number" value={adjustForm.hra} onChange={e => setAdjustForm({ ...adjustForm, hra: +e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Allowances (₹)</Label>
              <Input type="number" value={adjustForm.allowances} onChange={e => setAdjustForm({ ...adjustForm, allowances: +e.target.value })} />
            </div>
            <div className="p-3 rounded-lg bg-muted text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gross:</span>
                <span className="font-medium">₹{(adjustForm.basicSalary + adjustForm.hra + adjustForm.allowances).toLocaleString()}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-red-500 font-semibold">PF ({pfPercent}%):</span>
                <span className="text-red-500 font-semibold">-₹{adjustPfDeduction.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-bold mt-1">
                <span>Net:</span>
                <span className="text-accent">₹{Math.max(0, adjustForm.basicSalary + adjustForm.hra + adjustForm.allowances - adjustPfDeduction).toLocaleString()}</span>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setAdjustDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleAdjust}>Save Adjustment</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pending Approval Modal */}
      <Dialog open={!!selectedPendingMonth} onOpenChange={(open) => !open && setSelectedPendingMonth(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Pending Approval Details — {selectedPendingMonth?.month}</DialogTitle>
          </DialogHeader>
          <div className="mt-4 overflow-y-auto max-h-[70vh] rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/90 backdrop-blur z-10">
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Employee</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Net Salary</th>
                  <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {selectedPendingMonth?.records.map((rec: PayrollRecord) => {
                  const statusConf = STATUS_CONFIG[rec.status];
                  const StatusIcon = statusConf?.icon || FileText;
                  return (
                    <tr key={rec.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium text-foreground">{getEmployeeName(rec.employeeId)}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`gap-1 py-0.5 px-2 text-[10px] font-semibold ${statusConf?.color || 'bg-muted text-foreground'}`}>
                          <StatusIcon className="h-3 w-3" />
                          {statusConf?.label || rec.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-foreground">₹{rec.netSalary.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => setSelectedPayslip(rec)} className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="View payslip">
                            <FileText className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* TP Modals */}
      <TransactionPinModal
        open={tpModalOpen}
        onOpenChange={setTpModalOpen}
        onSuccess={onTpSuccess}
        actionName={tpActionName}
      />
      <TransactionPinRequiredModal
        open={tpRequiredOpen}
        onOpenChange={setTpRequiredOpen}
      />
    </div>
  );
};

export default Payroll;
