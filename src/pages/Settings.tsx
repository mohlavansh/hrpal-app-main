import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from 'next-themes';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  getOrgSettings, saveOrgSettings,
  getFinanceSettings, saveFinanceSettings,
  getAttendanceSettings, saveAttendanceSettings,
  getPayrollRuns, deletePayrollMonth,
  exportEmployeesCSV, exportPayrollCSV,
  getSecuritySettings, saveSecuritySettings
} from '@/lib/store';
import type { OrganizationSettings, FinanceSettings, AttendanceSettings, SecuritySettings } from '@/types';
import {
  Building2, Wallet, CalendarCheck, Palette, Database, AlertTriangle,
  Save, Download, Trash2, Sun, Moon, Lock, CheckCircle, ShieldCheck, Briefcase, Settings2, Fingerprint
} from 'lucide-react';
import { RolePermissionEditor } from '@/components/settings/RolePermissionEditor';
import { DepartmentEditor } from '@/components/settings/DepartmentEditor';
import { JobRoleEditor } from '@/components/settings/JobRoleEditor';
import { BiometricEditor } from '@/components/settings/BiometricEditor';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const THEME_COLORS = [
  { id: 'blue', name: 'Blue', class: 'bg-blue-500' },
  { id: 'purple', name: 'Purple', class: 'bg-purple-500' },
  { id: 'emerald', name: 'Emerald', class: 'bg-emerald-500' },
  { id: 'rose', name: 'Rose', class: 'bg-rose-500' },
  { id: 'amber', name: 'Amber', class: 'bg-amber-500' }
];

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const isReadOnly = user?.role === 'ufc';

  // Organization
  const [org, setOrg] = useState<OrganizationSettings>(getOrgSettings);
  // Finance / Payroll
  const [finance, setFinance] = useState<FinanceSettings>(getFinanceSettings);
  const [pfEnabled, setPfEnabled] = useState(true);
  const [lopEnabled, setLopEnabled] = useState(true);
  // Attendance
  const [att, setAtt] = useState<AttendanceSettings>(getAttendanceSettings);
  // Security
  const [security, setSecurity] = useState<SecuritySettings>(getSecuritySettings(user?.role || 'hr'));
  const [setTpDialogOpen, setSetTpDialogOpen] = useState(false);
  const [changeTpDialogOpen, setChangeTpDialogOpen] = useState(false);
  const [tpInput1, setTpInput1] = useState('');
  const [tpInput2, setTpInput2] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [tpError, setTpError] = useState('');

  // Danger zone
  const [deleteMonth, setDeleteMonth] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetFinal, setConfirmResetFinal] = useState(false);

  const payrollMonths = getPayrollRuns().map(r => r.month).sort().reverse();

  // Revert theme preview if not saved
  useEffect(() => {
    return () => {
      const savedOrg = getOrgSettings();
      document.documentElement.setAttribute('data-theme', savedOrg.themeColor || 'blue');
    };
  }, []);

  function saveOrg() {
    saveOrgSettings(org);
    toast({ title: 'Organization settings saved' });
  }
  function savePayrollConfig() {
    saveFinanceSettings(finance);
    toast({ title: 'Payroll configuration saved' });
  }
  function saveAttConfig() {
    saveAttendanceSettings(att);
    toast({ title: 'Attendance settings saved' });
  }

  function handleDeleteMonth() {
    if (!deleteMonth) return;
    deletePayrollMonth(deleteMonth);
    setConfirmDelete(false);
    setDeleteMonth('');
    toast({ title: `Payroll for ${deleteMonth} deleted` });
  }

  function handleResetAll() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('hr_'));
    keys.forEach(k => localStorage.removeItem(k));
    setConfirmReset(false);
    setConfirmResetFinal(false);
    toast({ title: 'All data has been reset', description: 'Refresh the page to see changes.' });
  }

  function handleSetTp() {
    if (tpInput1.length !== 6 || tpInput2.length !== 6) {
      setTpError('PIN must be 6 digits');
      return;
    }
    if (tpInput1 !== tpInput2) {
      setTpError('PINs do not match');
      return;
    }
    const roleKey = user?.role || 'hr';
    const newSec = { tpEnabled: true, tpHash: tpInput1 };
    saveSecuritySettings(roleKey, newSec);
    setSecurity(newSec);
    localStorage.removeItem(`hr_tp_attempts_${roleKey}`);
    localStorage.removeItem(`hr_tp_lockout_until_${roleKey}`);
    setSetTpDialogOpen(false);
    setTpInput1('');
    setTpInput2('');
    setTpError('');
    toast({ title: 'Transaction PIN set successfully' });
  }

  function handleChangeTp() {
    if (!currentPassword) {
      setTpError('Please enter your login password');
      return;
    }
    if (currentPassword !== 'password') { // Mock password check
      setTpError('Incorrect login password (hint: use "password")');
      return;
    }
    if (tpInput1.length !== 6 || tpInput2.length !== 6) {
      setTpError('New PIN must be 6 digits');
      return;
    }
    if (tpInput1 !== tpInput2) {
      setTpError('New PINs do not match');
      return;
    }
    const roleKey = user?.role || 'hr';
    const newSec = { ...security, tpHash: tpInput1 };
    saveSecuritySettings(roleKey, newSec);
    setSecurity(newSec);
    localStorage.removeItem(`hr_tp_attempts_${roleKey}`);
    localStorage.removeItem(`hr_tp_lockout_until_${roleKey}`);
    setChangeTpDialogOpen(false);
    setTpInput1('');
    setTpInput2('');
    setCurrentPassword('');
    setTpError('');
    toast({ title: 'Transaction PIN changed successfully' });
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isReadOnly ? 'View application configuration (read-only)' : 'Manage your application configuration'}
        </p>
      </div>

      <Tabs defaultValue="organization" className="space-y-4">
        <TabsList className="flex flex-wrap gap-1 h-auto p-1">
          <TabsTrigger value="organization" className="gap-1.5 text-xs"><Building2 className="h-3.5 w-3.5" />Organization</TabsTrigger>
          <TabsTrigger value="payroll" className="gap-1.5 text-xs"><Wallet className="h-3.5 w-3.5" />Payroll</TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1.5 text-xs"><CalendarCheck className="h-3.5 w-3.5" />Attendance</TabsTrigger>
          <TabsTrigger value="biometric" className="gap-1.5 text-xs"><Fingerprint className="h-3.5 w-3.5" />Biometrics</TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1.5 text-xs"><ShieldCheck className="h-3.5 w-3.5" />Permissions</TabsTrigger>
          <TabsTrigger value="data" className="gap-1.5 text-xs"><Database className="h-3.5 w-3.5" />Data & Backup</TabsTrigger>
          {!isReadOnly && <TabsTrigger value="danger" className="gap-1.5 text-xs text-destructive"><AlertTriangle className="h-3.5 w-3.5" />Danger Zone</TabsTrigger>}
        </TabsList>

        {/* Organization */}
        <TabsContent value="organization">
          <Card>
            <CardHeader>
              <CardTitle>Organization Settings</CardTitle>
              <CardDescription>Manage company details, departments, and job roles</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <Tabs defaultValue="company" className="w-full">
                <TabsList className="bg-muted w-full justify-start rounded-lg p-1 h-auto flex-wrap">
                  <TabsTrigger value="company" className="rounded-md text-xs py-1.5 px-3">Company Details</TabsTrigger>
                  <TabsTrigger value="departments" className="rounded-md gap-2 text-xs py-1.5 px-3">
                    <Building2 className="h-3.5 w-3.5" /> Departments
                  </TabsTrigger>
                  <TabsTrigger value="roles" className="rounded-md gap-2 text-xs py-1.5 px-3">
                    <Briefcase className="h-3.5 w-3.5" /> Job Roles
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="company" className="pt-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Company Name</Label>
                      <Input value={org.companyName} onChange={e => setOrg({ ...org, companyName: e.target.value })} disabled={isReadOnly} />
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Email</Label>
                      <Input type="email" value={org.contactEmail} onChange={e => setOrg({ ...org, contactEmail: e.target.value })} disabled={isReadOnly} />
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Phone</Label>
                      <Input value={org.contactPhone} onChange={e => setOrg({ ...org, contactPhone: e.target.value })} disabled={isReadOnly} />
                    </div>
                    <div className="space-y-2">
                      <Label>Currency</Label>
                      <Select value={org.currency} onValueChange={v => setOrg({ ...org, currency: v })} disabled={isReadOnly}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="INR">INR (₹)</SelectItem>
                          <SelectItem value="USD">USD ($)</SelectItem>
                          <SelectItem value="EUR">EUR (€)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Financial Year Starts</Label>
                      <Select value={String(org.fyStartMonth)} onValueChange={v => setOrg({ ...org, fyStartMonth: Number(v) })} disabled={isReadOnly}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {MONTHS.map((m, i) => (
                            <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Registered Address</Label>
                    <Input value={org.address} onChange={e => setOrg({ ...org, address: e.target.value })} disabled={isReadOnly} />
                  </div>

                  <div className="space-y-2 pt-2 border-t mt-4 border-border/50">
                    <Label className="block mt-4 mb-3">Theme Color</Label>
                    <div className="flex items-center gap-4">
                      {THEME_COLORS.map(color => (
                        <button
                          key={color.id}
                          type="button"
                          disabled={isReadOnly}
                          className={`w-8 h-8 rounded-full shadow-sm ${color.class} ${org.themeColor === color.id || (!org.themeColor && color.id === 'blue') ? 'ring-2 ring-offset-2 ring-primary ring-offset-background scale-110' : 'opacity-70 hover:opacity-100 hover:scale-105'} transition-all duration-200`}
                          title={color.name}
                          onClick={() => {
                            setOrg({ ...org, themeColor: color.id });
                            document.documentElement.setAttribute('data-theme', color.id);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  {!isReadOnly && (
                    <Button onClick={saveOrg} className="gap-2"><Save className="h-4 w-4" />Save Details</Button>
                  )}
                </TabsContent>

                <TabsContent value="departments" className="pt-6">
                  <DepartmentEditor />
                </TabsContent>

                <TabsContent value="roles" className="pt-6">
                  <JobRoleEditor />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payroll */}
        <TabsContent value="payroll">
          <Card className="border-none shadow-none bg-transparent">
            <CardHeader className="px-0 pt-0">
              <CardTitle className="text-xl font-semibold">Payroll Configuration</CardTitle>
              <CardDescription>Configure salary structure, schedules, and calculation logic</CardDescription>
            </CardHeader>
            <CardContent className="px-0 space-y-6">

              {/* Section 1: Salary Schedule */}
              <div className="liquid-glass-card border-none shadow-none border border-border/60 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <CalendarCheck className="h-4 w-4" />
                  </div>
                  <h3 className="font-semibold text-lg">Salary Schedule</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payroll Due Day</Label>
                    <Select value={String(finance.payrollDueDay)} onValueChange={v => setFinance({ ...finance, payrollDueDay: Number(v) })} disabled={isReadOnly}>
                      <SelectTrigger className="rounded-lg h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 28 }, (_, i) => (
                          <SelectItem key={i + 1} value={String(i + 1)}>{i + 1}{i + 1 === 1 ? 'st' : i + 1 === 2 ? 'nd' : i + 1 === 3 ? 'rd' : 'th'} of the month</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">The day monthly salary records are finalized.</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Working Days Method</Label>
                    <Select value={finance.workingDaysMethod} onValueChange={v => setFinance({ ...finance, workingDaysMethod: v as any })} disabled={isReadOnly}>
                      <SelectTrigger className="rounded-lg h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixed">Fixed Days (Standard)</SelectItem>
                        <SelectItem value="calendar">Calendar Days (Variable)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {finance.workingDaysMethod === 'fixed' && (
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Fixed Working Days</Label>
                      <Input type="number" min={1} max={31} value={finance.fixedWorkingDays} onChange={e => setFinance({ ...finance, fixedWorkingDays: Number(e.target.value) })} disabled={isReadOnly} className="rounded-lg h-11" />
                    </div>
                  )}
                </div>
              </div>

              {/* Section 2: Salary Components */}
              <div className="liquid-glass-card border-none shadow-none border border-border/60 rounded-xl p-6 shadow-sm space-y-6">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-8 w-8 rounded-lg bg-success/10 flex items-center justify-center text-success">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <h3 className="font-semibold text-lg">Salary Components</h3>
                </div>

                <div className="space-y-4">
                  {/* PF Group */}
                  <div className="p-4 rounded-xl border border-border/40 bg-muted/20 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <p className="font-medium">Provident Fund (PF)</p>
                        <p className="text-xs text-muted-foreground">Enable employee PF contributions</p>
                      </div>
                      <Switch checked={finance.pfEnabled} onCheckedChange={v => setFinance({ ...finance, pfEnabled: v })} disabled={isReadOnly} />
                    </div>
                    {finance.pfEnabled && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border/40">
                        <div className="space-y-2">
                          <Label className="text-xs">Contribution %</Label>
                          <Input type="number" step={0.5} value={finance.pfPercentage} onChange={e => setFinance({ ...finance, pfPercentage: Number(e.target.value) })} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Calculation Base</Label>
                          <Select value={finance.pfCalculationBase} onValueChange={v => setFinance({ ...finance, pfCalculationBase: v as any })}>
                            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="basic">On Basic Salary Only</SelectItem>
                              <SelectItem value="gross">On Gross Salary</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Other Components Group */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between p-4 rounded-xl border border-border/40">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Other Additions</p>
                        <p className="text-[11px] text-muted-foreground">Allow bonus/incentives</p>
                      </div>
                      <Switch checked={finance.otherAdditionsEnabled} onCheckedChange={v => setFinance({ ...finance, otherAdditionsEnabled: v })} disabled={isReadOnly} />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl border border-border/40">
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Other Deductions</p>
                        <p className="text-[11px] text-muted-foreground">Allow miscellaneous deductions</p>
                      </div>
                      <Switch checked={finance.otherDeductionsEnabled} onCheckedChange={v => setFinance({ ...finance, otherDeductionsEnabled: v })} disabled={isReadOnly} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Calculation Rules */}
              <div className="liquid-glass-card border-none shadow-none border border-border/60 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-8 w-8 rounded-lg bg-warning/10 flex items-center justify-center text-warning">
                    <Settings2 className="h-4 w-4" />
                  </div>
                  <h3 className="font-semibold text-lg">Calculation Rules</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Rounding Rules</Label>
                    <Select value={finance.roundingRule} onValueChange={v => setFinance({ ...finance, roundingRule: v as any })} disabled={isReadOnly}>
                      <SelectTrigger className="rounded-lg h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Rounding</SelectItem>
                        <SelectItem value="nearest">Nearest Whole Number</SelectItem>
                        <SelectItem value="up">Always Round Up</SelectItem>
                        <SelectItem value="down">Always Round Down</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">LOP Calculation Basis</Label>
                    <Select value={finance.lopCalculationMethod} onValueChange={v => setFinance({ ...finance, lopCalculationMethod: v as any })} disabled={isReadOnly}>
                      <SelectTrigger className="rounded-lg h-11"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gross_per_day">Deduct from Gross (Recommended)</SelectItem>
                        <SelectItem value="basic_per_day">Deduct from Basic Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Section 4: Security Controls */}
              <div className="liquid-glass-card border-none shadow-none border border-border/60 rounded-xl p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="h-8 w-8 rounded-lg bg-destructive/10 flex items-center justify-center text-destructive">
                    <Lock className="h-4 w-4" />
                  </div>
                  <h3 className="font-semibold text-lg">Security Controls</h3>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl border border-border/40 bg-muted/10">
                  <div className="space-y-1">
                    <p className="font-medium">Transaction PIN (TP)</p>
                    <p className="text-xs text-muted-foreground">Require a 6-digit PIN for sensitive payroll actions (Hold/Approve/Delete)</p>
                  </div>
                  <Switch
                    checked={security.tpEnabled}
                    onCheckedChange={(v) => {
                      if (v && !security.tpHash) {
                        setSetTpDialogOpen(true);
                      } else {
                        const newSec = { ...security, tpEnabled: v };
                        saveSecuritySettings(user?.role || 'hr', newSec);
                        setSecurity(newSec);
                      }
                    }}
                    disabled={isReadOnly}
                  />
                </div>
                {security.tpEnabled && (
                  <div className="flex gap-3">
                    <Button variant="outline" size="sm" onClick={() => setChangeTpDialogOpen(true)} className="text-xs rounded-full px-4 h-9">
                      Change PIN
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => {
                      const newSec = { ...security, tpEnabled: false };
                      saveSecuritySettings(user?.role || 'hr', newSec);
                      setSecurity(newSec);
                      toast({ title: 'Transaction PIN disabled' });
                    }} className="text-xs text-destructive rounded-full px-4 h-9">
                      Disable
                    </Button>
                  </div>
                )}
              </div>

              {!isReadOnly && (
                <div className="pt-4 flex justify-end">
                  <Button onClick={savePayrollConfig} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full px-8 shadow-md">
                    <Save className="h-4 w-4" /> Save Configuration
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attendance */}
        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Attendance Settings</CardTitle>
              <CardDescription>Working days, overtime, and auto-calculation rules</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Working Days per Month</Label>
                  <Input type="number" min={1} max={31} value={att.workingDaysPerMonth} onChange={e => setAtt({ ...att, workingDaysPerMonth: Number(e.target.value) })} disabled={isReadOnly} />
                </div>
                <div className="space-y-2">
                  <Label>Overtime Rate (multiplier)</Label>
                  <Input type="number" min={1} max={5} step={0.25} value={att.overtimeRate} onChange={e => setAtt({ ...att, overtimeRate: Number(e.target.value) })} disabled={isReadOnly} />
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border p-4">
                  <div>
                    <p className="font-medium text-foreground">Late Mark Rules</p>
                    <p className="text-sm text-muted-foreground">Enable late marking and penalties</p>
                  </div>
                  <Switch checked={att.lateMarkEnabled} onCheckedChange={v => setAtt({ ...att, lateMarkEnabled: v })} disabled={isReadOnly} />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border p-4">
                  <div>
                    <p className="font-medium text-foreground">Auto LOP Calculation</p>
                    <p className="text-sm text-muted-foreground">Automatically calculate Loss of Pay from attendance</p>
                  </div>
                  <Switch checked={att.autoLopEnabled} onCheckedChange={v => setAtt({ ...att, autoLopEnabled: v })} disabled={isReadOnly} />
                </div>
              </div>
              {!isReadOnly && (
                <Button onClick={saveAttConfig} className="gap-2"><Save className="h-4 w-4" />Save Attendance Settings</Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Permissions */}
        <TabsContent value="permissions">
          <RolePermissionEditor />
        </TabsContent>



        {/* Biometrics */}
        <TabsContent value="biometric">
          <BiometricEditor />
        </TabsContent>

        {/* Data & Backup */}
        <TabsContent value="data">
          <Card>
            <CardHeader>
              <CardTitle>Data & Backup</CardTitle>
              <CardDescription>Export your data</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button variant="outline" className="gap-2 justify-start" onClick={() => { exportEmployeesCSV(); toast({ title: 'Employees exported' }); }}>
                  <Download className="h-4 w-4" />Export Employees (CSV)
                </Button>
                <Button variant="outline" className="gap-2 justify-start" onClick={() => { exportPayrollCSV(); toast({ title: 'Payroll exported' }); }}>
                  <Download className="h-4 w-4" />Export Payroll History (CSV)
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone */}
        {!isReadOnly && (
          <TabsContent value="danger">
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />Danger Zone
                </CardTitle>
                <CardDescription>Irreversible actions — proceed with caution</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Delete Payroll Month */}
                <div className="flex items-center justify-between rounded-lg border border-destructive/30 p-4">
                  <div>
                    <p className="font-medium text-foreground">Delete Payroll Month</p>
                    <p className="text-sm text-muted-foreground">Remove all payroll records for a specific month</p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Select value={deleteMonth} onValueChange={setDeleteMonth}>
                      <SelectTrigger className="w-[140px]"><SelectValue placeholder="Select month" /></SelectTrigger>
                      <SelectContent>
                        {payrollMonths.map(m => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="destructive" size="sm" disabled={!deleteMonth} onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Reset All */}
                <div className="flex items-center justify-between rounded-lg border border-destructive/30 p-4">
                  <div>
                    <p className="font-medium text-foreground">Reset All Data</p>
                    <p className="text-sm text-muted-foreground">Permanently delete all employees, payroll, attendance, and settings</p>
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => setConfirmReset(true)}>
                    Reset Everything
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Confirm Delete Month */}
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Payroll for {deleteMonth}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently remove all payroll records and the run entry for this month.</p>
          <div className="flex gap-2 justify-end mt-4">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteMonth}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Reset All */}
      <Dialog open={confirmReset} onOpenChange={v => { setConfirmReset(v); setConfirmResetFinal(false); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive">Reset All Data?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This will permanently delete ALL data including employees, payroll, attendance, and settings. This cannot be undone.</p>
          {!confirmResetFinal ? (
            <div className="flex gap-2 justify-end mt-4">
              <Button variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button variant="destructive" onClick={() => setConfirmResetFinal(true)}>I understand, continue</Button>
            </div>
          ) : (
            <div className="flex gap-2 justify-end mt-4">
              <Button variant="outline" onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button variant="destructive" onClick={handleResetAll}>Confirm Reset Everything</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Set TP Dialog */}
      <Dialog open={setTpDialogOpen} onOpenChange={setSetTpDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Set Transaction PIN</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">Create a 6-digit PIN to securely authorize salary actions.</p>
            <div className="space-y-2">
              <Label>Enter 6-digit PIN</Label>
              <Input type="password" inputMode="numeric" maxLength={6} value={tpInput1} onChange={e => { setTpInput1(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center" />
            </div>
            <div className="space-y-2">
              <Label>Confirm PIN</Label>
              <Input type="password" inputMode="numeric" maxLength={6} value={tpInput2} onChange={e => { setTpInput2(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center" />
            </div>
            {tpError && <p className="text-sm text-destructive">{tpError}</p>}
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setSetTpDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSetTp}>Save PIN</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change TP Dialog */}
      <Dialog open={changeTpDialogOpen} onOpenChange={setChangeTpDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change Transaction PIN</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Login Password</Label>
              <Input type="password" value={currentPassword} onChange={e => { setCurrentPassword(e.target.value); setTpError(''); }} placeholder="Enter current login password" />
            </div>
            <div className="pt-2 space-y-2">
              <Label>New 6-digit PIN</Label>
              <Input type="password" inputMode="numeric" maxLength={6} value={tpInput1} onChange={e => { setTpInput1(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center" />
            </div>
            <div className="space-y-2">
              <Label>Confirm New PIN</Label>
              <Input type="password" inputMode="numeric" maxLength={6} value={tpInput2} onChange={e => { setTpInput2(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center" />
            </div>
            {tpError && <p className="text-sm text-destructive">{tpError}</p>}
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setChangeTpDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleChangeTp}>Update PIN</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
