import React, { useState, useMemo, useEffect } from 'react';
import { getEmployees, addEmployee, updateEmployee, deleteEmployee, getPayroll, getSalaryHistoryForEmployee, getSecuritySettings, getDepartments, getJobRoles } from '@/lib/store';
import { Employee } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/contexts/PermissionsContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { Plus, Search, Pencil, Trash2, Eye, EyeOff, Wallet, History, CalendarDays } from 'lucide-react';
import { EmployeeCalendar } from '@/components/EmployeeCalendar';
import { TransactionPinModal } from '@/components/TransactionPinModal';
import { TransactionPinRequiredModal } from '@/components/TransactionPinRequiredModal';

const emptyEmployee: Omit<Employee, 'id'> = {
  employeeId: '', fullName: '', phone: '', email: '', address: '',
  joiningDate: '', department: '', role: '', basicSalary: 0, hra: 0,
  allowances: 0, status: 'active',
  bankName: '', accountHolderName: '', accountNumber: '', ifscCode: '', branchName: '',
  emergencyContactName: '', emergencyRelationship: '', emergencyPhone: '', emergencyAddress: '',
  aadhaarNumber: '', panNumber: '', uanNumber: '', dateOfBirth: '',
};

const Employees = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState(getEmployees);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [viewing, setViewing] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyEmployee);

  const departments = useMemo(() => getDepartments().filter(d => d.isActive), []);
  const allRoles = useMemo(() => getJobRoles().filter(r => r.isActive), []);

  // Masking & Security State
  const [unmaskedSections, setUnmaskedSections] = useState<Record<string, boolean>>({});
  const [tpRequiredOpen, setTpRequiredOpen] = useState(false);
  const [tpModalOpen, setTpModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [tpActionName, setTpActionName] = useState('');

  const { hasPermission } = usePermissions();
  const canAdd = hasPermission('employees.add');
  const canEdit = hasPermission('employees.edit');
  const canDelete = hasPermission('employees.delete');
  const canView = hasPermission('employees.view');

  const filtered = useMemo(() => {
    if (!search) return employees;
    const s = search.toLowerCase();
    return employees.filter(e => e.fullName.toLowerCase().includes(s) || e.employeeId.toLowerCase().includes(s));
  }, [employees, search]);

  const openAdd = () => { setEditing(null); setForm(emptyEmployee); setDialogOpen(true); };
  const openEdit = (emp: Employee) => { setEditing(emp); setForm({ ...emptyEmployee, ...emp }); setDialogOpen(true); };
  const openView = (emp: Employee) => {
    executeWithTpCheck(`View ${emp.fullName}'s profile`, () => {
      setViewing(emp);
      setUnmaskedSections({});
      setViewDialogOpen(true);
    }, true);
  };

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

  const toggleMask = (section: string) => {
    if (unmaskedSections[section]) {
      setUnmaskedSections(prev => ({ ...prev, [section]: false }));
    } else {
      executeWithTpCheck(`View ${section} details`, () => {
        setUnmaskedSections(prev => ({ ...prev, [section]: true }));
      }, true);
    }
  };

  const renderMasked = (value: string | undefined, section: string, isSensitive: boolean = true) => {
    if (!value) return '-';
    if (!isSensitive || unmaskedSections[section]) return value;
    return '••••••••' + (value.length > 4 ? value.slice(-4) : '');
  };

  const handleSave = () => {
    if (!form.fullName || !form.employeeId || !form.department) {
      toast({ title: 'Validation Error', description: 'Fill in required fields', variant: 'destructive' });
      return;
    }
    if (editing) {
      const updated = updateEmployee({ ...form, id: editing.id }, user?.name);
      setEmployees(updated);
      toast({ title: 'Employee updated' });
    } else {
      const newEmp: Employee = { ...form, id: Date.now().toString() };
      const updated = addEmployee(newEmp);
      setEmployees(updated);
      toast({ title: 'Employee added' });
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: string) => {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    executeWithTpCheck(`Delete employee ${emp.fullName}`, () => {
      if (window.confirm(`Are you sure you want to delete ${emp.fullName}? This action cannot be undone.`)) {
        const updated = deleteEmployee(id);
        setEmployees(updated);
        toast({
          title: 'Employee deleted',
          description: `${emp.fullName} has been removed from the system.`,
        });
      }
    });
  };

  const roles = useMemo(() => {
    if (!form.department) return [];
    const deptId = departments.find(d => d.name === form.department)?.id;
    return allRoles.filter(r => r.departmentId === deptId);
  }, [form.department, departments, allRoles]);

  const handleRoleChange = (roleName: string) => {
    const roleObj = roles.find(r => r.name === roleName);
    if (roleObj) {
      setForm({
        ...form,
        role: roleName,
        basicSalary: roleObj.defaultSalary,
        // Reset or set other role-specific defaults if needed
      });
    } else {
      setForm({ ...form, role: roleName });
    }
  };

  // Salary summary data for viewing employee
  const viewingPayroll = useMemo(() => {
    if (!viewing) return [];
    return getPayroll().filter(p => p.employeeId === viewing.id && p.status === 'approved')
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [viewing]);

  const viewingSalaryHistory = useMemo(() => {
    if (!viewing) return [];
    return getSalaryHistoryForEmployee(viewing.id);
  }, [viewing]);

  const lastPaid = viewingPayroll[0];
  const currentYear = new Date().getFullYear().toString();
  const ytdTotal = viewingPayroll.filter(p => p.month.startsWith(currentYear)).reduce((s, p) => s + p.netSalary, 0);
  const allTimeTotal = viewingPayroll.reduce((s, p) => s + p.netSalary, 0);
  const totalMonthsPaid = viewingPayroll.length;

  return (
    <div className="animate-fade-in">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title text-[28px] font-semibold">Employees</h1>
          <p className="page-subtitle text-base">{employees.length} total employees</p>
        </div>
        {canAdd && (
          <Button onClick={openAdd} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full px-6 shadow-md">
            <Plus className="h-4 w-4" /> Add Employee
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-md mb-6 shadow-sm rounded-full liquid-glass-card border-none shadow-none">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or ID..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-10 rounded-full border-border bg-transparent focus-visible:ring-1 focus-visible:ring-primary"
        />
      </div>

      {/* Table */}
      <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-5 py-4 font-medium text-muted-foreground">ID</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground">Name</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">Department</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden lg:table-cell">Role</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden sm:table-cell">Status</th>
                <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(emp => (
                <tr key={emp.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{emp.employeeId}</td>
                  <td className="px-5 py-3 font-medium text-foreground">{emp.fullName}</td>
                  <td className="px-5 py-3 text-muted-foreground hidden md:table-cell">{emp.department}</td>
                  <td className="px-5 py-3 text-muted-foreground hidden lg:table-cell">{emp.role}</td>
                  <td className="px-5 py-3 hidden sm:table-cell">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${emp.status === 'active'
                      ? 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]'
                      : 'bg-muted text-muted-foreground border-border'
                      }`}>
                      {emp.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1 justify-end">
                      {canView && <button onClick={() => openView(emp)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="View"><Eye className="h-4 w-4" /></button>}
                      {canEdit && (
                        <button onClick={() => openEdit(emp)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Edit"><Pencil className="h-4 w-4" /></button>
                      )}
                      {canDelete && (
                        <button onClick={() => handleDelete(emp.id)} className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="text-center py-8 text-muted-foreground">No employees found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      {(canAdd || canEdit) && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing ? 'Edit Employee' : 'Add Employee'}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 mt-4">
              {/* Basic Info */}
              <div className="space-y-2">
                <Label>Employee ID *</Label>
                <Input value={form.employeeId} onChange={e => setForm({ ...form, employeeId: e.target.value })} placeholder="EMP009" />
              </div>
              <div className="space-y-2">
                <Label>Full Name *</Label>
                <Input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-span-2 space-y-2">
                <Label>Address</Label>
                <Input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Joining Date</Label>
                <Input type="date" value={form.joiningDate} onChange={e => setForm({ ...form, joiningDate: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input type="date" value={form.dateOfBirth} onChange={e => setForm({ ...form, dateOfBirth: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Department *</Label>
                <Select value={form.department} onValueChange={v => setForm({ ...form, department: v, role: '' })}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {departments.map(d => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={form.role} onValueChange={handleRoleChange} disabled={!form.department}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {roles.map(r => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={v => setForm({ ...form, status: v as 'active' | 'inactive' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Basic Salary (₹)</Label>
                <Input type="number" value={form.basicSalary} onChange={e => setForm({ ...form, basicSalary: +e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>HRA (₹)</Label>
                <Input type="number" value={form.hra} onChange={e => setForm({ ...form, hra: +e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Allowances (₹)</Label>
                <Input type="number" value={form.allowances} onChange={e => setForm({ ...form, allowances: +e.target.value })} />
              </div>

              {/* Bank Details */}
              <div className="col-span-2 mt-4">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">🏦 Bank Details</h3>
              </div>
              <div className="space-y-2">
                <Label>Bank Name</Label>
                <Input value={form.bankName || ''} onChange={e => setForm({ ...form, bankName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Account Holder Name</Label>
                <Input value={form.accountHolderName || ''} onChange={e => setForm({ ...form, accountHolderName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Account Number</Label>
                <Input value={form.accountNumber || ''} onChange={e => setForm({ ...form, accountNumber: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>IFSC Code</Label>
                <Input value={form.ifscCode || ''} onChange={e => setForm({ ...form, ifscCode: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Branch Name</Label>
                <Input value={form.branchName || ''} onChange={e => setForm({ ...form, branchName: e.target.value })} />
              </div>

              {/* Emergency Contact */}
              <div className="col-span-2 mt-4">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">🚨 Emergency Contact</h3>
              </div>
              <div className="space-y-2">
                <Label>Contact Name</Label>
                <Input value={form.emergencyContactName || ''} onChange={e => setForm({ ...form, emergencyContactName: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Relationship</Label>
                <Input value={form.emergencyRelationship || ''} onChange={e => setForm({ ...form, emergencyRelationship: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input value={form.emergencyPhone || ''} onChange={e => setForm({ ...form, emergencyPhone: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Address</Label>
                <Input value={form.emergencyAddress || ''} onChange={e => setForm({ ...form, emergencyAddress: e.target.value })} />
              </div>

              {/* Government Details */}
              <div className="col-span-2 mt-4">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">🪪 Government Details</h3>
              </div>
              <div className="space-y-2">
                <Label>Aadhaar Number</Label>
                <Input value={form.aadhaarNumber || ''} onChange={e => setForm({ ...form, aadhaarNumber: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>PAN Number</Label>
                <Input value={form.panNumber || ''} onChange={e => setForm({ ...form, panNumber: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>UAN Number</Label>
                <Input value={form.uanNumber || ''} onChange={e => setForm({ ...form, uanNumber: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>{editing ? 'Update' : 'Add'} Employee</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* View Dialog with Salary Summary & History */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Employee Profile</DialogTitle>
          </DialogHeader>
          {viewing && (
            <Tabs defaultValue="details" className="mt-4">
              <TabsList className="w-full">
                <TabsTrigger value="details" className="flex-1">Details</TabsTrigger>
                <TabsTrigger value="calendar" className="flex-1 gap-1">
                  <CalendarDays className="h-3.5 w-3.5" /> Calendar
                </TabsTrigger>
                <TabsTrigger value="salary" className="flex-1 gap-1">
                  <Wallet className="h-3.5 w-3.5" /> Salary
                </TabsTrigger>
                <TabsTrigger value="history" className="flex-1 gap-1">
                  <History className="h-3.5 w-3.5" /> History
                </TabsTrigger>
              </TabsList>

              <TabsContent value="details">
                <div className="mt-4 space-y-6">
                  {/* Basic Details */}
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {[
                      ['Employee ID', viewing.employeeId],
                      ['Full Name', viewing.fullName],
                      ['Date of Birth', viewing.dateOfBirth],
                      ['Phone', viewing.phone],
                      ['Email', viewing.email],
                      ['Address', viewing.address],
                      ['Joining Date', viewing.joiningDate],
                      ['Department', viewing.department],
                      ['Role', viewing.role],
                      ['Basic Salary', `₹${(viewing.basicSalary || 0).toLocaleString()}`],
                      ['HRA', `₹${(viewing.hra || 0).toLocaleString()}`],
                      ['Allowances', `₹${(viewing.allowances || 0).toLocaleString()}`],
                      ['Gross Salary', `₹${((viewing.basicSalary || 0) + (viewing.hra || 0) + (viewing.allowances || 0)).toLocaleString()}`],
                      ['Status', viewing.status],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-muted-foreground text-xs">{label}</p>
                        <p className="font-medium text-foreground capitalize">{value || '-'}</p>
                      </div>
                    ))}
                  </div>

                  {/* Bank Details */}
                  {(viewing.bankName || viewing.accountNumber) && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
                        <h4 className="text-sm font-semibold text-foreground">🏦 Bank Details</h4>
                        <Button variant="ghost" size="sm" onClick={() => toggleMask('bank')} className="h-6 px-2 text-muted-foreground hover:text-foreground">
                          {unmaskedSections.bank ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        {[
                          ['Bank Name', viewing.bankName, false],
                          ['Account Holder', viewing.accountHolderName, false],
                          ['Account Number', viewing.accountNumber, true],
                          ['IFSC Code', viewing.ifscCode, true],
                          ['Branch', viewing.branchName, false],
                        ].map(([label, value, sensitive]) => (
                          <div key={label as string}>
                            <p className="text-muted-foreground text-xs">{label}</p>
                            <p className="font-medium text-foreground">{renderMasked(value as string, 'bank', sensitive as boolean)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Emergency Contact */}
                  {(viewing.emergencyContactName || viewing.emergencyPhone) && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
                        <h4 className="text-sm font-semibold text-foreground">🚨 Emergency Contact</h4>
                        <Button variant="ghost" size="sm" onClick={() => toggleMask('emergency')} className="h-6 px-2 text-muted-foreground hover:text-foreground">
                          {unmaskedSections.emergency ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        {[
                          ['Name', viewing.emergencyContactName, false],
                          ['Relationship', viewing.emergencyRelationship, false],
                          ['Phone', viewing.emergencyPhone, true],
                          ['Address', viewing.emergencyAddress, false],
                        ].map(([label, value, sensitive]) => (
                          <div key={label as string}>
                            <p className="text-muted-foreground text-xs">{label}</p>
                            <p className="font-medium text-foreground">{renderMasked(value as string, 'emergency', sensitive as boolean)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Government Details */}
                  {(viewing.aadhaarNumber || viewing.panNumber || viewing.uanNumber) && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
                        <h4 className="text-sm font-semibold text-foreground">🪪 Government Details</h4>
                        <Button variant="ghost" size="sm" onClick={() => toggleMask('govt')} className="h-6 px-2 text-muted-foreground hover:text-foreground">
                          {unmaskedSections.govt ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        {[
                          ['Aadhaar Number', viewing.aadhaarNumber, true],
                          ['PAN Number', viewing.panNumber, true],
                          ['UAN Number', viewing.uanNumber, true],
                        ].map(([label, value, sensitive]) => (
                          <div key={label as string}>
                            <p className="text-muted-foreground text-xs">{label}</p>
                            <p className="font-medium text-foreground">{renderMasked(value as string, 'govt', sensitive as boolean)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="calendar">
                <div className="mt-4">
                  <EmployeeCalendar employeeId={viewing.id} />
                </div>
              </TabsContent>

              <TabsContent value="salary">
                <div className="mt-4 space-y-4">
                  {totalMonthsPaid === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Wallet className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm font-medium">No salary paid yet</p>
                    </div>
                  ) : (
                    <>
                      <div className="stat-card">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Last Salary Paid</p>
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <p className="text-muted-foreground text-xs">Month</p>
                            <p className="font-medium text-foreground">{lastPaid.month}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground text-xs">Net Salary</p>
                            <p className="font-bold text-accent">₹{lastPaid.netSalary.toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground text-xs">Paid Date</p>
                            <p className="font-medium text-foreground">{lastPaid.paidAt ? new Date(lastPaid.paidAt).toLocaleDateString() : '-'}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground text-xs">Status</p>
                            <Badge className="bg-success/10 text-success border-success/20">Approved</Badge>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="stat-card text-center">
                          <p className="text-xs text-muted-foreground">YTD ({currentYear})</p>
                          <p className="text-lg font-bold text-foreground mt-1">₹{ytdTotal.toLocaleString()}</p>
                        </div>
                        <div className="stat-card text-center">
                          <p className="text-xs text-muted-foreground">All-Time</p>
                          <p className="text-lg font-bold text-foreground mt-1">₹{allTimeTotal.toLocaleString()}</p>
                        </div>
                        <div className="stat-card text-center">
                          <p className="text-xs text-muted-foreground">Months Paid</p>
                          <p className="text-lg font-bold text-foreground mt-1">{totalMonthsPaid}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="history">
                <div className="mt-4">
                  {viewingSalaryHistory.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <History className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm font-medium">No salary changes recorded</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/50">
                            <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">Effective</th>
                            <th className="text-right px-3 py-2 font-medium text-muted-foreground text-xs">Basic</th>
                            <th className="text-right px-3 py-2 font-medium text-muted-foreground text-xs">HRA</th>
                            <th className="text-right px-3 py-2 font-medium text-muted-foreground text-xs">Allow.</th>
                            <th className="text-right px-3 py-2 font-medium text-muted-foreground text-xs">Gross</th>
                            <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {viewingSalaryHistory.map(h => (
                            <tr key={h.id} className="border-b border-border last:border-0">
                              <td className="px-3 py-2 text-foreground">{h.effectiveFrom}</td>
                              <td className="px-3 py-2 text-right text-foreground">₹{(h.basicSalary || 0).toLocaleString()}</td>
                              <td className="px-3 py-2 text-right text-foreground">₹{(h.hra || 0).toLocaleString()}</td>
                              <td className="px-3 py-2 text-right text-foreground">₹{(h.allowances || 0).toLocaleString()}</td>
                              <td className="px-3 py-2 text-right font-medium text-foreground">₹{((h.basicSalary || 0) + (h.hra || 0) + (h.allowances || 0)).toLocaleString()}</td>
                              <td className="px-3 py-2 text-muted-foreground">{h.changedBy}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          )}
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

export default Employees;
