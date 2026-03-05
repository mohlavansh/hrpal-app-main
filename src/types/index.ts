export type UserRole = 'hr' | 'ufc';

export interface User {
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatarUrl?: string;
  lastLoginAt?: string;
  lastPasswordChangeAt?: string;
  lastTpChangeAt?: string;
}

export interface UserSession {
  id: string;
  device: string;
  ip: string;
  loginTime: string;
}

export interface Department {
  id: string;
  name: string;
  isActive: boolean;
}

export interface JobRole {
  id: string;
  name: string;
  departmentId: string;
  defaultSalary: number;
  isOvertimeEligible: boolean;
  isPfApplicable: boolean;
  isEsiApplicable: boolean;
  isActive: boolean;
}

export interface Employee {
  id: string;
  employeeId: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  joiningDate: string;
  department: string; // Keep as string for compatibility, can store Department.name or Department.id
  role: string;       // Keep as string for compatibility, can store JobRole.name or JobRole.id
  basicSalary: number;
  hra: number;
  allowances: number;
  status: 'active' | 'inactive';
  // Bank Details
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
  // Emergency Contact
  emergencyContactName?: string;
  emergencyRelationship?: string;
  emergencyPhone?: string;
  emergencyAddress?: string;
  // Government Details
  aadhaarNumber?: string;
  panNumber?: string;
  uanNumber?: string;
  dateOfBirth?: string;
  avatarUrl?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'half-day' | 'leave';

export interface AttendanceRecord {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn?: string; // ISODateString
  checkOut?: string; // ISODateString
  workingHours?: number;
  lateMinutes?: number;
  overtimeMinutes?: number;
}

// Biometric Types
export type SyncMode = 'local' | 'cloud';
export type DeviceStatus = 'active' | 'error' | 'offline';
export type PunchType = 'IN' | 'OUT';

export interface BiometricDevice {
  id: string;
  organizationId: string;
  name: string;
  ip: string;
  port: number;
  secret: string;
  syncMode: SyncMode;
  syncInterval: number; // in minutes, 0 = manual
  lastSyncAt?: string;
  status: DeviceStatus;
}

export interface BiometricLog {
  id: string;
  organizationId: string;
  deviceId: string;
  deviceUserId: string; // Employee ID as known to the biometric machine
  employeeId?: string; // Mapped to internal Employee ID
  timestamp: string; // ISODateString
  punchType: PunchType;
  createdAt: string;
}

export type PayrollStatus = 'draft' | 'pending_verification' | 'hold' | 'approved';

export interface PayrollRecord {
  id: string;
  employeeId: string;
  month: string; // YYYY-MM
  basicSalary: number;
  hra: number;
  allowances: number;
  grossSalary: number;
  pfDeduction: number;
  netSalary: number;
  workingDays: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  financialYear: string;
  paymentStatus: 'unpaid' | 'paid';
  paymentDate?: string;
  generatedAt: string;
  status: PayrollStatus;
  submittedBy?: string;
  submittedAt?: string;
  holdReason?: string;
  heldBy?: string;
  heldAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  paidAt?: string;
}

export interface PayrollRun {
  month: string;
  status: PayrollStatus;
  generatedAt: string;
  generatedBy: string;
  submittedBy?: string;
  submittedAt?: string;
  holdReason?: string;
  heldBy?: string;
  heldAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface SalaryHistoryRecord {
  id: string;
  employeeId: string;
  basicSalary: number;
  hra: number;
  allowances: number;
  effectiveFrom: string;
  changedBy: string;
  createdAt: string;
}

export interface FinanceSettings {
  payrollDueDay: number;
  pfPercentage: number;
  pfEnabled: boolean;
  pfCalculationBase: 'basic' | 'gross';
  roundingRule: 'none' | 'nearest' | 'up' | 'down';
  workingDaysMethod: 'fixed' | 'calendar';
  fixedWorkingDays: number;
  lopCalculationMethod: 'gross_per_day' | 'basic_per_day';
  otherAdditionsEnabled: boolean;
  otherDeductionsEnabled: boolean;
}

export interface OrganizationSettings {
  companyName: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  fyStartMonth: number;
  currency: string;
  themeColor?: string;
}

export interface AttendanceSettings {
  workingDaysPerMonth: number;
  overtimeRate: number;
  lateMarkEnabled: boolean;
  autoLopEnabled: boolean;
}

export interface SecuritySettings {
  tpEnabled: boolean;
  tpHash: string;
  lastPasswordChangeAt?: string;
  lastTpChangeAt?: string;
}

export const DEPARTMENTS = [
  'Admin & General',
  'Human Resources',
  'Sales',
  'Finance',
  'Front Office',
  'Food & Beverages',
  'Food Production',
  'Housekeeping',
  'Engineering',
  'Security',
] as const;

export const DEPARTMENT_ROLES: Record<string, string[]> = {
  'Admin & General': ['General Manager'],
  'Human Resources': ['Human Resource Manager', 'Learning & Development', 'HR Associate'],
  'Sales': ['Director of Sales', 'Sales Executive'],
  'Finance': ['Unit Finance Controller', 'Finance Manager', 'Finance Executive', 'Finance Associate'],
  'Front Office': ['FOM', 'AFOM', 'Duty Manager', 'Guest Service Associate'],
  'Food & Beverages': ['Food & Beverage Manager', 'Banquet Manager', 'Restaurant Manager', 'Bar Manager', 'F&B Executive', 'F&B Captain', 'F&B Guest Service Associate'],
  'Food Production': ['Executive Chef', 'Sous Chef', 'Commis'],
  'Housekeeping': ['Executive Housekeeper', 'Assistant Housekeeper', 'Supervisor', 'Desk Attendant', 'Room Attendant'],
  'Engineering': ['Chief Engineer', 'Assistant Chief Engineer', 'Engineering Executive', 'Technician'],
  'Security': ['CSO', 'Security Supervisor', 'Security Officer', 'Security Guard'],
};

export interface ImportLogEntry {
  id: string;
  fileName: string;
  importedAt: string;
  importedBy: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  date: string;
  failures: { row: number; employeeId: string; reason: string }[];
}

export type NotificationType = 'system' | 'payroll' | 'employee' | 'attendance';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  createdAt: string;
  read: boolean;
}

export type AppPermission =
  | 'payroll.view' | 'payroll.create' | 'payroll.edit' | 'payroll.process'
  | 'attendance.view' | 'attendance.edit'
  | 'employees.view' | 'employees.add' | 'employees.edit' | 'employees.delete'
  | 'settings.view' | 'settings.edit';

export const DEFAULT_PERMISSIONS: Record<UserRole, AppPermission[]> = {
  hr: [
    'payroll.view', 'payroll.create', 'payroll.edit', 'payroll.process',
    'attendance.view', 'attendance.edit',
    'employees.view', 'employees.add', 'employees.edit', 'employees.delete',
    'settings.view', 'settings.edit'
  ],
  ufc: [
    'payroll.view', 'payroll.process',
    'attendance.view',
    'employees.view',
    'settings.view'
  ],
};
