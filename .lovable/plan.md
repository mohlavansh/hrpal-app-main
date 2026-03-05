

# Settings Page Implementation Plan

This plan adds a comprehensive Settings page to the HRMS app and fixes the existing crash bug.

---

## Bug Fix: "Cannot read properties of undefined" Crash

The `toLocaleString` crash occurs when legacy payroll/employee data in localStorage is missing newer fields (`hra`, `grossSalary`, `pfDeduction`, `allowances`). We need to add defensive fallbacks across all pages that display these values.

**Files affected:** `src/pages/Employees.tsx` (lines 339, 341, 342, 487-490), `src/lib/payslipPdf.ts` (lines 72-76, 89)

---

## New Settings Page (`src/pages/Settings.tsx`)

A tabbed settings page accessible from sidebar navigation (HR only for editing, UFC read-only).

### Tab Structure:

**1. Organization Settings**
- Company Name (text input, saved to localStorage)
- Registered Address
- Contact Email / Phone
- Financial Year Start (dropdown, default: April)
- Currency (default: INR)

**2. Payroll Configuration**
- Basic %, HRA %, Allowances toggle
- PF Enabled toggle + PF % editable (current default: 12%)
- LOP Deduction toggle
- Payroll Due Day (current setting)

**3. Attendance Settings**
- Working Days per Month (number input)
- Overtime rate
- Late Mark rules toggle
- Auto LOP calculation toggle

**4. Appearance**
- Light/Dark mode toggle (fix: ensure default is Light mode)
- Uses existing `next-themes` integration

**5. Data & Backup**
- Export Employees as CSV
- Export Payroll History as CSV
- These use the existing `xlsx` library

**6. Danger Zone**
- Delete Payroll Month (select month, confirm)
- Reset all data (double confirmation)

### Sections deferred (no backend):
- User & Role Management (requires auth backend)
- Payment Integration (future webhook)
- Security (2FA, session timeout - requires backend)
- Logo Upload (requires storage)
- Expense Tracking (Finance module was removed per user request)

---

## Technical Details

### New Types (in `src/types/index.ts`):

```text
OrganizationSettings {
  companyName: string
  address: string
  contactEmail: string
  contactPhone: string
  fyStartMonth: number (default 4)
  currency: string (default 'INR')
}

AttendanceSettings {
  workingDaysPerMonth: number
  overtimeRate: number
  lateMarkEnabled: boolean
  autoLopEnabled: boolean
}
```

Update `FinanceSettings` to include attendance settings or create separate storage key.

### New Store Functions (in `src/lib/store.ts`):
- `getOrgSettings()` / `saveOrgSettings()`
- `getAttendanceSettings()` / `saveAttendanceSettings()`
- `deletePayrollMonth(month: string)` - removes payroll records and run for a month
- `exportEmployeesCSV()` - generates CSV blob
- `exportPayrollCSV()` - generates CSV blob

### Navigation Update (`src/components/AppLayout.tsx`):
- Add "Settings" nav item with Settings icon
- Visible to both HR and UFC (UFC sees read-only)

### Route Update (`src/App.tsx`):
- Add `/settings` route

### Dark Mode Fix:
- Change `defaultTheme` in ThemeProvider from current value to `"light"` (already set correctly, but ensure localStorage doesn't override)

---

## Files to Create
- `src/pages/Settings.tsx`

## Files to Modify
| File | Changes |
|------|---------|
| `src/types/index.ts` | Add OrganizationSettings, AttendanceSettings types |
| `src/lib/store.ts` | Add org/attendance settings store, deletePayrollMonth, export functions |
| `src/components/AppLayout.tsx` | Add Settings nav item |
| `src/App.tsx` | Add /settings route |
| `src/pages/Employees.tsx` | Add safe fallbacks for toLocaleString calls |
| `src/lib/payslipPdf.ts` | Add safe fallbacks |

