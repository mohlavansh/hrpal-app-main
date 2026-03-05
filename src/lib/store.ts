import { User, UserSession, Employee, AttendanceRecord, PayrollRecord, PayrollRun, SalaryHistoryRecord, ImportLogEntry, FinanceSettings, OrganizationSettings, AttendanceSettings, SecuritySettings, AppNotification, NotificationType, AppPermission, UserRole, DEFAULT_PERMISSIONS, Department, JobRole, DEPARTMENTS, DEPARTMENT_ROLES, BiometricDevice, BiometricLog } from '@/types';
import * as XLSX from 'xlsx';
import { SEED_EMPLOYEES } from './mockEmployees';

const STORAGE_KEYS = {
  employees: 'hr_employees',
  attendance: 'hr_attendance',
  payroll: 'hr_payroll',
  payrollRuns: 'hr_payroll_runs',
  salaryHistory: 'hr_salary_history',
  importLogs: 'hr_import_logs',
  financeSettings: 'hr_finance_settings',
  orgSettings: 'hr_org_settings',
  attendanceSettings: 'hr_attendance_settings',
  securitySettings: 'hr_security_settings',
  notifications: 'hr_notifications',
  userProfiles: 'hr_user_profiles',
  userSessions: 'hr_user_sessions',
  rolePermissions: 'hr_role_permissions',
  departments: 'hr_departments',
  jobRoles: 'hr_job_roles',
  biometricDevices: 'hr_biometric_devices',
  biometricLogs: 'hr_biometric_logs',
};

// Helper: compute financial year from YYYY-MM
function computeFinancialYear(month: string): string {
  const [year, m] = month.split('-').map(Number);
  if (m >= 4) return `${year}-${(year + 1).toString().slice(2)}`;
  return `${year - 1}-${year.toString().slice(2)}`;
}

// Helper method definition

function getOrSeed<T>(key: string, seed: T[]): T[] {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  localStorage.setItem(key, JSON.stringify(seed));
  return seed;
}

function save<T>(key: string, data: T[]) {
  localStorage.setItem(key, JSON.stringify(data));
}

// Employees
export function getEmployees(): Employee[] {
  const current = getOrSeed(STORAGE_KEYS.employees, SEED_EMPLOYEES);
  // Force seed if we still have the original 8 employees
  if (current.length < 10) {
    saveEmployees(SEED_EMPLOYEES);
    return SEED_EMPLOYEES;
  }
  return current;
}

export function saveEmployees(employees: Employee[]) {
  save(STORAGE_KEYS.employees, employees);
}

export function addEmployee(emp: Employee) {
  const all = getEmployees();
  all.push(emp);
  saveEmployees(all);
  addNotification('Employee Added', `${emp.fullName} was onboarded.`, 'employee');
  return all;
}

export function updateEmployee(emp: Employee, changedBy?: string) {
  const all = getEmployees();
  const existing = all.find(e => e.id === emp.id);

  if (existing && changedBy && (
    existing.basicSalary !== emp.basicSalary ||
    existing.hra !== emp.hra ||
    existing.allowances !== emp.allowances
  )) {
    addSalaryHistory({
      id: Date.now().toString(),
      employeeId: emp.id,
      basicSalary: emp.basicSalary,
      hra: emp.hra,
      allowances: emp.allowances,
      effectiveFrom: new Date().toISOString().split('T')[0],
      changedBy,
      createdAt: new Date().toISOString(),
    });
  }

  const updated = all.map(e => e.id === emp.id ? emp : e);
  saveEmployees(updated);
  if (changedBy) addNotification('Employee Updated', `${emp.fullName}'s details were updated by ${changedBy}.`, 'employee');
  return updated;
}

export function deleteEmployee(id: string) {
  const all = getEmployees();
  const deletedEmp = all.find(e => e.id === id);
  const remaining = all.filter(e => e.id !== id);
  saveEmployees(remaining);
  if (deletedEmp) addNotification('Employee Removed', `${deletedEmp.fullName} was removed from the system.`, 'employee');
  return remaining;
}

// Attendance
export function getAttendance(): AttendanceRecord[] {
  return getOrSeed(STORAGE_KEYS.attendance, []);
}

export function saveAttendance(records: AttendanceRecord[]) {
  save(STORAGE_KEYS.attendance, records);
}

export function setAttendanceForDate(date: string, records: { employeeId: string; status: AttendanceRecord['status'] }[]) {
  const all = getAttendance().filter(a => a.date !== date);
  records.forEach(r => all.push({ ...r, date }));
  saveAttendance(all);
  addNotification('Attendance Updated', `Attendance records for ${new Date(date).toLocaleDateString()} were updated.`, 'attendance');
  return all;
}

// Payroll Runs
export function getPayrollRuns(): PayrollRun[] {
  return getOrSeed(STORAGE_KEYS.payrollRuns, []);
}

export function savePayrollRuns(runs: PayrollRun[]) {
  save(STORAGE_KEYS.payrollRuns, runs);
}

export function getPayrollRunForMonth(month: string): PayrollRun | undefined {
  return getPayrollRuns().find(r => r.month === month);
}

function upsertPayrollRun(run: PayrollRun) {
  const all = getPayrollRuns().filter(r => r.month !== run.month);
  all.push(run);
  savePayrollRuns(all);
}

// Finance Settings
export function getFinanceSettings(): FinanceSettings {
  const saved = localStorage.getItem(STORAGE_KEYS.financeSettings);
  return saved ? JSON.parse(saved) : {
    payrollDueDay: 5,
    pfPercentage: 12,
    pfEnabled: true,
    pfCalculationBase: 'basic',
    roundingRule: 'nearest',
    workingDaysMethod: 'fixed',
    fixedWorkingDays: 26,
    lopCalculationMethod: 'gross_per_day',
    otherAdditionsEnabled: true,
    otherDeductionsEnabled: true,
  };
}

export function saveFinanceSettings(settings: FinanceSettings) {
  localStorage.setItem(STORAGE_KEYS.financeSettings, JSON.stringify(settings));
}

// Payroll
export function getPayroll(): PayrollRecord[] {
  return getOrSeed(STORAGE_KEYS.payroll, []);
}

export function savePayroll(records: PayrollRecord[]) {
  save(STORAGE_KEYS.payroll, records);
}

export function generatePayroll(month: string, generatedBy: string, lopOverrides?: Record<string, number>): PayrollRecord[] {
  const employees = getEmployees().filter(e => e.status === 'active');
  const attendance = getAttendance().filter(a => a.date.startsWith(month));
  const existing = getPayroll();
  const settings = getFinanceSettings();
  const attSettings = getAttendanceSettings();

  const run = getPayrollRunForMonth(month);
  if (run && run.status === 'approved') {
    return existing;
  }

  const [year, m] = month.split('-').map(Number);
  const daysInMonth = new Date(year, m, 0).getDate();
  const workingDays = Array.from({ length: daysInMonth }, (_, i) => new Date(year, m - 1, i + 1))
    .filter(d => d.getDay() !== 0).length;

  const financialYear = computeFinancialYear(month);
  const pfRate = (settings.pfPercentage || 12) / 100;

  const newRecords: PayrollRecord[] = employees.map(emp => {
    const empAtt = attendance.filter(a => a.employeeId === emp.id);
    const presentDays = empAtt.filter(a => a.status === 'present').length;
    const halfDays = empAtt.filter(a => a.status === 'half-day').length;
    const absentDays = empAtt.filter(a => a.status === 'absent').length;

    let totalLateMinutes = 0;
    let totalOvertimeMinutes = 0;
    empAtt.forEach(a => {
      if (a.lateMinutes) totalLateMinutes += a.lateMinutes;
      if (a.overtimeMinutes) totalOvertimeMinutes += a.overtimeMinutes;
    });

    const hra = emp.hra || 0;
    const basicInfo = emp.basicSalary;
    const standardGross = basicInfo + hra + emp.allowances;
    const perDayGross = standardGross / workingDays;
    const perMinuteGross = perDayGross / (9 * 60);

    let lopAmount = lopOverrides?.[emp.id] || 0;

    // Auto LOP
    if (attSettings.autoLopEnabled) {
      lopAmount += (absentDays * perDayGross) + (halfDays * (perDayGross / 2));
    }

    // Late Mark Deduction
    if (attSettings.lateMarkEnabled && totalLateMinutes > 0) {
      lopAmount += totalLateMinutes * perMinuteGross;
    }

    // Overtime Bonus
    let overtimeBonus = 0;
    if (totalOvertimeMinutes > 0) {
      overtimeBonus = totalOvertimeMinutes * perMinuteGross * (attSettings.overtimeRate || 1.5);
    }

    const grossSalary = Math.round(standardGross - lopAmount + overtimeBonus);

    let pfDeduction = 0;
    if (settings.pfEnabled) {
      const pfBase = settings.pfCalculationBase === 'gross' ? grossSalary : basicInfo;
      pfDeduction = Math.round(Math.max(0, pfBase) * pfRate);
    }

    const netSalary = Math.round(Math.max(0, grossSalary - pfDeduction));

    return {
      id: `${emp.id}-${month}`,
      employeeId: emp.id,
      month,
      basicSalary: emp.basicSalary,
      hra,
      allowances: Math.round(emp.allowances - lopAmount + overtimeBonus), // Adjust allowances to fit gross
      grossSalary,
      pfDeduction,
      netSalary,
      workingDays,
      presentDays,
      absentDays,
      halfDays,
      financialYear,
      paymentStatus: 'unpaid' as const,
      generatedAt: new Date().toISOString(),
      status: 'draft' as const,
    };
  });

  const filtered = existing.filter(p => p.month !== month);
  const final = [...filtered, ...newRecords];
  savePayroll(final);

  upsertPayrollRun({
    month,
    status: 'draft',
    generatedAt: new Date().toISOString(),
    generatedBy,
  });

  addNotification('Payroll Generated', `Draft payroll for ${month} was generated by ${generatedBy}.`, 'payroll');

  return final;
}


export function submitPayroll(month: string, submittedBy: string) {
  const run = getPayrollRunForMonth(month);
  if (!run || run.status !== 'draft') return false;

  upsertPayrollRun({
    ...run,
    status: 'pending_verification',
    submittedBy,
    submittedAt: new Date().toISOString(),
  });

  const all = getPayroll().map(p =>
    p.month === month ? { ...p, status: 'pending_verification' as const, submittedBy, submittedAt: new Date().toISOString() } : p
  );
  savePayroll(all);
  addNotification('Payroll Submitted', `Payroll for ${month} was submitted for verification by ${submittedBy}.`, 'payroll');
  return true;
}

export function holdPayroll(month: string, heldBy: string, reason: string) {
  const run = getPayrollRunForMonth(month);
  if (!run || (run.status !== 'pending_verification' && run.status !== 'hold')) return false;

  upsertPayrollRun({
    ...run,
    status: 'hold',
    holdReason: reason,
    heldBy,
    heldAt: new Date().toISOString(),
  });

  const all = getPayroll().map(p =>
    p.month === month ? { ...p, status: 'hold' as const, holdReason: reason, heldBy, heldAt: new Date().toISOString() } : p
  );
  savePayroll(all);
  addNotification('Payroll On Hold', `Payroll for ${month} was put on hold by ${heldBy}.`, 'system');
  return true;
}

export function removeHoldPayroll(month: string) {
  const run = getPayrollRunForMonth(month);
  if (!run || run.status !== 'hold') return false;

  upsertPayrollRun({
    ...run,
    status: 'pending_verification',
    holdReason: undefined,
    heldBy: undefined,
    heldAt: undefined,
  });

  const all = getPayroll().map(p =>
    p.month === month ? { ...p, status: 'pending_verification' as const, holdReason: undefined, heldBy: undefined, heldAt: undefined } : p
  );
  savePayroll(all);
  return true;
}

export function approvePayroll(month: string, approvedBy: string) {
  const run = getPayrollRunForMonth(month);
  if (!run || (run.status !== 'pending_verification' && run.status !== 'hold')) return false;

  const now = new Date().toISOString();
  upsertPayrollRun({
    ...run,
    status: 'approved',
    approvedBy,
    approvedAt: now,
  });

  const all = getPayroll().map(p =>
    p.month === month ? {
      ...p,
      status: 'approved' as const,
      approvedBy,
      approvedAt: now,
      paidAt: now,
      paymentStatus: 'paid' as const,
      paymentDate: now,
    } : p
  );
  savePayroll(all);
  addNotification('Payroll Approved', `Payroll for ${month} was approved and paid by ${approvedBy}.`, 'payroll');
  return true;
}

export function adjustPayslip(payslipId: string, updates: Partial<Pick<PayrollRecord, 'basicSalary' | 'hra' | 'allowances'>>) {
  const all = getPayroll();
  const idx = all.findIndex(p => p.id === payslipId);
  if (idx < 0) return all;

  const rec = all[idx];
  if (rec.status !== 'pending_verification' && rec.status !== 'hold') return all;

  const settings = getFinanceSettings();
  const pfRate = (settings.pfPercentage || 12) / 100;

  const basic = updates.basicSalary ?? rec.basicSalary;
  const hra = updates.hra ?? rec.hra;
  const allowances = updates.allowances ?? rec.allowances;
  const gross = basic + hra + allowances;
  const pf = Math.round(basic * pfRate);
  const net = Math.max(0, gross - pf);

  all[idx] = { ...rec, basicSalary: basic, hra, allowances, grossSalary: gross, pfDeduction: pf, netSalary: net };
  savePayroll(all);
  return all;
}

// Salary History
export function getSalaryHistory(): SalaryHistoryRecord[] {
  return getOrSeed(STORAGE_KEYS.salaryHistory, []);
}

export function addSalaryHistory(record: SalaryHistoryRecord) {
  const all = getSalaryHistory();
  all.push(record);
  save(STORAGE_KEYS.salaryHistory, all);
}

export function getSalaryHistoryForEmployee(employeeId: string): SalaryHistoryRecord[] {
  return getSalaryHistory().filter(s => s.employeeId === employeeId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Import Logs
export function getImportLogs(): ImportLogEntry[] {
  return getOrSeed(STORAGE_KEYS.importLogs, []);
}

export function addImportLog(log: ImportLogEntry) {
  const all = getImportLogs();
  all.unshift(log);
  save(STORAGE_KEYS.importLogs, all);
  addNotification('Data Imported', `A bulk import file was uploaded by ${log.importedBy}.`, 'system');
}

export function bulkSetAttendance(records: { employeeId: string; date: string; status: AttendanceRecord['status'] }[]) {
  const all = getAttendance();
  records.forEach(r => {
    const idx = all.findIndex(a => a.employeeId === r.employeeId && a.date === r.date);
    if (idx >= 0) all[idx] = r;
    else all.push(r);
  });
  saveAttendance(all);
  return all;
}

// Organization Settings
export function getOrgSettings(): OrganizationSettings {
  const saved = localStorage.getItem(STORAGE_KEYS.orgSettings);
  return saved ? JSON.parse(saved) : {
    companyName: 'PayrollPro Hotel',
    address: '',
    contactEmail: '',
    contactPhone: '',
    fyStartMonth: 4,
    currency: 'INR',
    themeColor: 'blue',
  };
}

export function saveOrgSettings(settings: OrganizationSettings) {
  localStorage.setItem(STORAGE_KEYS.orgSettings, JSON.stringify(settings));
}

// Attendance Settings
export function getAttendanceSettings(): AttendanceSettings {
  const saved = localStorage.getItem(STORAGE_KEYS.attendanceSettings);
  return saved ? JSON.parse(saved) : {
    workingDaysPerMonth: 26,
    overtimeRate: 1.5,
    lateMarkEnabled: false,
    autoLopEnabled: true,
  };
}

export function saveAttendanceSettings(settings: AttendanceSettings) {
  localStorage.setItem(STORAGE_KEYS.attendanceSettings, JSON.stringify(settings));
}

// Security Settings
export function getSecuritySettings(userRole: string): SecuritySettings {
  const key = `${STORAGE_KEYS.securitySettings}_${userRole}`;
  const saved = localStorage.getItem(key);
  return saved ? JSON.parse(saved) : {
    tpEnabled: false,
    tpHash: '',
  };
}

export function saveSecuritySettings(userRole: string, settings: SecuritySettings) {
  const key = `${STORAGE_KEYS.securitySettings}_${userRole}`;
  localStorage.setItem(key, JSON.stringify(settings));
}

// User Profiles
export function getUserProfile(role: string): Partial<User> {
  const saved = localStorage.getItem(`${STORAGE_KEYS.userProfiles}_${role}`);
  if (saved) return JSON.parse(saved);

  // Default values
  return {
    phone: role === 'hr' ? '9876543210' : '9123456789',
    lastLoginAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
  };
}

export function saveUserProfile(role: string, profile: Partial<User>) {
  localStorage.setItem(`${STORAGE_KEYS.userProfiles}_${role}`, JSON.stringify(profile));
}

// User Sessions
export function getUserSessions(role: string): UserSession[] {
  const saved = localStorage.getItem(`${STORAGE_KEYS.userSessions}_${role}`);
  if (saved) return JSON.parse(saved);

  const defaultSessions: UserSession[] = [
    { id: '1', device: 'Chrome on Windows 11', ip: '192.168.1.1', loginTime: new Date(Date.now() - 3600000).toISOString() },
    { id: '2', device: 'Safari on iPhone 15', ip: '10.0.0.45', loginTime: new Date(Date.now() - 86400000).toISOString() },
  ];
  localStorage.setItem(`${STORAGE_KEYS.userSessions}_${role}`, JSON.stringify(defaultSessions));
  return defaultSessions;
}

export function logoutSession(role: string, sessionId: string) {
  const filtered = getUserSessions(role).filter(s => s.id !== sessionId);
  localStorage.setItem(`${STORAGE_KEYS.userSessions}_${role}`, JSON.stringify(filtered));
}

export function logoutAllSessions(role: string) {
  localStorage.setItem(`${STORAGE_KEYS.userSessions}_${role}`, JSON.stringify([]));
}

// Notifications
export function getNotifications(): AppNotification[] {
  return getOrSeed(STORAGE_KEYS.notifications, []);
}

export function saveNotifications(notes: AppNotification[]) {
  save(STORAGE_KEYS.notifications, notes);
}

export function addNotification(title: string, message: string, type: NotificationType) {
  const notes = getNotifications();
  notes.unshift({
    id: Date.now().toString() + Math.random().toString(36).substring(7),
    title,
    message,
    type,
    createdAt: new Date().toISOString(),
    read: false,
  });
  // Keep last 50
  if (notes.length > 50) notes.pop();
  saveNotifications(notes);
}

export function markNotificationsRead() {
  const notes = getNotifications().map(n => ({ ...n, read: true }));
  saveNotifications(notes);
}

// Delete payroll month
export function deletePayrollMonth(month: string) {
  const payroll = getPayroll().filter(p => p.month !== month);
  savePayroll(payroll);
  const runs = getPayrollRuns().filter(r => r.month !== month);
  savePayrollRuns(runs);
}

// Export helpers
export function exportEmployeesCSV() {
  const employees = getEmployees();
  const ws = XLSX.utils.json_to_sheet(employees.map(e => ({
    'Employee ID': e.employeeId,
    'Full Name': e.fullName,
    'Phone': e.phone,
    'Email': e.email,
    'Department': e.department,
    'Role': e.role,
    'Basic Salary': e.basicSalary,
    'HRA': e.hra || 0,
    'Allowances': e.allowances,
    'Status': e.status,
    'Joining Date': e.joiningDate,
  })));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Employees');
  XLSX.writeFile(wb, 'employees_export.csv', { bookType: 'csv' });
}

export function exportPayrollCSV() {
  const payroll = getPayroll();
  const employees = getEmployees();
  const empMap = Object.fromEntries(employees.map(e => [e.id, e]));
  const ws = XLSX.utils.json_to_sheet(payroll.map(p => ({
    'Employee ID': empMap[p.employeeId]?.employeeId || p.employeeId,
    'Employee Name': empMap[p.employeeId]?.fullName || '-',
    'Month': p.month,
    'Financial Year': p.financialYear || '-',
    'Basic Salary': p.basicSalary,
    'HRA': p.hra || 0,
    'Allowances': p.allowances,
    'Gross Salary': p.grossSalary || 0,
    'PF Deduction': p.pfDeduction || 0,
    'Net Salary': p.netSalary,
    'Payment Status': p.paymentStatus || '-',
    'Status': p.status,
  })));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Payroll');
  XLSX.writeFile(wb, 'payroll_export.csv', { bookType: 'csv' });
}
// Role Permissions
export function getRolePermissions(): Record<UserRole, AppPermission[]> {
  const saved = localStorage.getItem(STORAGE_KEYS.rolePermissions);
  return saved ? JSON.parse(saved) : DEFAULT_PERMISSIONS;
}

export function saveRolePermissions(permissions: Record<UserRole, AppPermission[]>) {
  localStorage.setItem(STORAGE_KEYS.rolePermissions, JSON.stringify(permissions));
}

// Departments
export function getDepartments(): Department[] {
  const saved = localStorage.getItem(STORAGE_KEYS.departments);
  if (saved) return JSON.parse(saved);

  // Initial Seed from constants
  const seeded = DEPARTMENTS.map((name, i) => ({
    id: (i + 1).toString(),
    name,
    isActive: true
  }));
  saveDepartments(seeded);
  return seeded;
}

export function saveDepartments(depts: Department[]) {
  save(STORAGE_KEYS.departments, depts);
}

export function addDepartment(name: string) {
  const all = getDepartments();
  const newDept: Department = { id: Date.now().toString(), name, isActive: true };
  all.push(newDept);
  saveDepartments(all);
  return all;
}

export function updateDepartment(dept: Department) {
  const all = getDepartments();
  const updated = all.map(d => d.id === dept.id ? dept : d);
  saveDepartments(updated);
  return updated;
}

export function deleteDepartment(id: string) {
  const employees = getEmployees();
  const dept = getDepartments().find(d => d.id === id);
  if (!dept) return getDepartments();

  // Check if any employee is assigned (checking by name or ID)
  const isAssigned = employees.some(e => e.department === dept.name);
  if (isAssigned) {
    throw new Error('Cannot delete department: Employees are currently assigned to it.');
  }

  const remaining = getDepartments().filter(d => d.id !== id);
  saveDepartments(remaining);
  return remaining;
}

// Job Roles
export function getJobRoles(): JobRole[] {
  const saved = localStorage.getItem(STORAGE_KEYS.jobRoles);
  if (saved) return JSON.parse(saved);

  // Initial Seed from constants
  const depts = getDepartments();
  const seeded: JobRole[] = [];
  Object.entries(DEPARTMENT_ROLES).forEach(([deptName, roleNames]) => {
    const dept = depts.find(d => d.name === deptName);
    if (dept) {
      roleNames.forEach((name, i) => {
        seeded.push({
          id: `${dept.id}-${i + 1}`,
          name,
          departmentId: dept.id,
          defaultSalary: 25000,
          isOvertimeEligible: true,
          isPfApplicable: true,
          isEsiApplicable: true,
          isActive: true
        });
      });
    }
  });
  saveJobRoles(seeded);
  return seeded;
}

export function saveJobRoles(roles: JobRole[]) {
  save(STORAGE_KEYS.jobRoles, roles);
}

export function addJobRole(role: Omit<JobRole, 'id'>) {
  const all = getJobRoles();
  const newRole: JobRole = { ...role, id: Date.now().toString() };
  all.push(newRole);
  saveJobRoles(all);
  return all;
}

export function updateJobRole(role: JobRole) {
  const all = getJobRoles();
  const updated = all.map(r => r.id === role.id ? role : r);
  saveJobRoles(updated);
  return updated;
}

export function deleteJobRole(id: string) {
  const employees = getEmployees();
  const role = getJobRoles().find(r => r.id === id);
  if (!role) return getJobRoles();

  // Check if any employee is assigned
  const isAssigned = employees.some(e => e.role === role.name);
  if (isAssigned) {
    throw new Error('Cannot delete job role: Employees are currently assigned to it.');
  }

  const remaining = getJobRoles().filter(r => r.id !== id);
  saveJobRoles(remaining);
  return remaining;
}

// ==========================================
// BIOMETRIC INTEGRATION & ATTENDANCE PROCESSING
// ==========================================

export function getBiometricDevices(): BiometricDevice[] {
  return getOrSeed(STORAGE_KEYS.biometricDevices, []);
}

export function saveBiometricDevices(devices: BiometricDevice[]) {
  save(STORAGE_KEYS.biometricDevices, devices);
}

export function addBiometricDevice(device: Omit<BiometricDevice, 'id' | 'status'>) {
  const all = getBiometricDevices();
  const newDevice: BiometricDevice = { ...device, id: Date.now().toString(), status: 'active' };
  all.push(newDevice);
  saveBiometricDevices(all);
  return all;
}

export function updateBiometricDevice(device: BiometricDevice) {
  const all = getBiometricDevices();
  const updated = all.map(d => d.id === device.id ? device : d);
  saveBiometricDevices(updated);
  return updated;
}

export function deleteBiometricDevice(id: string) {
  const remaining = getBiometricDevices().filter(d => d.id !== id);
  saveBiometricDevices(remaining);
  return remaining;
}

export function getBiometricLogs(): BiometricLog[] {
  return getOrSeed(STORAGE_KEYS.biometricLogs, []);
}

export function saveBiometricLogs(logs: BiometricLog[]) {
  save(STORAGE_KEYS.biometricLogs, logs);
}

// Receive Log from Webhook / Local Sync
export function receiveBiometricLog(log: Omit<BiometricLog, 'id' | 'createdAt'>) {
  const allLogs = getBiometricLogs();

  // Prevent exact duplicate (same user, exact same timestamp)
  const isDuplicate = allLogs.some(l => l.deviceUserId === log.deviceUserId && l.timestamp === log.timestamp);
  if (isDuplicate) return false;

  const newLog: BiometricLog = {
    ...log,
    id: Date.now().toString() + Math.random().toString(36).substring(7),
    createdAt: new Date().toISOString()
  };

  allLogs.push(newLog);
  saveBiometricLogs(allLogs);

  // Trigger processing engine
  processDailyAttendance(log.timestamp.split('T')[0]);

  return true;
}

// Processing Engine: Convert raw logs to AttendanceRecords
export function processDailyAttendance(dateString: string) {
  const logs = getBiometricLogs().filter(l => l.timestamp.startsWith(dateString));
  const employees = getEmployees();
  const currentAttendance = getAttendance();
  const settings = getAttendanceSettings();

  const workingSecondsNeeded = settings.workingDaysPerMonth ? (8.5 * 3600) : (9 * 3600); // 9 hours default

  // Group logs by employee
  const logsByUser: Record<string, BiometricLog[]> = {};
  logs.forEach(l => {
    // Attempt to match deviceUserId to an employeeId if unknown
    // In a real system, we'd have a mapping table. For now, assume deviceUserId matches employee.id or employee.employeeId
    const employee = employees.find(e => e.id === l.deviceUserId || e.employeeId === l.deviceUserId || l.employeeId === e.id);
    if (!employee) return; // Skip unmatched logs

    const empId = employee.id;
    if (!logsByUser[empId]) logsByUser[empId] = [];
    logsByUser[empId].push(l);
  });

  const newRecords: AttendanceRecord[] = [];

  Object.entries(logsByUser).forEach(([empId, empLogs]) => {
    // Sort chronologically
    empLogs.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const checkInTime = empLogs[0].timestamp;
    const checkOutTime = empLogs[empLogs.length - 1].timestamp;

    const inDate = new Date(checkInTime);
    const outDate = new Date(checkOutTime);

    // Only calculate hours if there's at least a 1 minute difference (prevents single-punch anomalies)
    let workingSeconds = 0;
    let lateMinutes = 0;

    if (inDate.getTime() !== outDate.getTime()) {
      workingSeconds = (outDate.getTime() - inDate.getTime()) / 1000;
    }

    const workingHours = workingSeconds / 3600;
    const expectedStartTime = new Date(`${dateString}T09:30:00`).getTime(); // Assuming 9:30 AM is late

    if (inDate.getTime() > expectedStartTime) {
      lateMinutes = Math.floor((inDate.getTime() - expectedStartTime) / 60000);
    }

    let status: AttendanceRecord['status'] = 'absent';
    if (workingHours >= 8) status = 'present';
    else if (workingHours >= 4) status = 'half-day';
    else if (empLogs.length > 0) status = 'present'; // Fallback if they punched but maybe missed checkout. Mark present for review.

    newRecords.push({
      employeeId: empId,
      date: dateString,
      status,
      checkIn: checkInTime,
      checkOut: inDate.getTime() !== outDate.getTime() ? checkOutTime : undefined,
      workingHours,
      lateMinutes,
      overtimeMinutes: workingHours > 9 ? Math.floor((workingHours - 9) * 60) : 0
    });
  });

  // Merge into existing
  const updatedAttendance = currentAttendance.filter(a => a.date !== dateString || !newRecords.some(n => n.employeeId === a.employeeId));
  updatedAttendance.push(...newRecords);

  saveAttendance(updatedAttendance);
}
