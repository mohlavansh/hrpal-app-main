import React, { useState, useMemo, useCallback } from 'react';
import { usePermissions } from '@/contexts/PermissionsContext';
import { AppPermission } from '@/types';
import { getEmployees, getAttendance, setAttendanceForDate } from '@/lib/store';
import { AttendanceStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Save, CheckCircle } from 'lucide-react';
import { AttendanceImport } from '@/components/AttendanceImport';

const STATUS_COLORS: Record<AttendanceStatus, string> = {
  present: 'bg-success/10 text-success border-success/20',
  absent: 'bg-destructive/10 text-destructive border-destructive/20',
  'half-day': 'bg-warning/10 text-warning border-warning/20',
  leave: 'bg-info/10 text-info border-info/20',
};

const Attendance = () => {
  const [refreshKey, setRefreshKey] = useState(0);
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission('attendance.edit');

  const employees = useMemo(() => getEmployees().filter(e => e.status === 'active'), []);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const allAttendance = useMemo(() => getAttendance(), [refreshKey]);

  const existingForDate = useMemo(() => {
    const map: Record<string, AttendanceStatus> = {};
    allAttendance.filter(a => a.date === date).forEach(a => { map[a.employeeId] = a.status; });
    return map;
  }, [allAttendance, date]);

  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});

  // Initialize records when date changes
  React.useEffect(() => {
    const init: Record<string, AttendanceStatus> = {};
    employees.forEach(emp => {
      init[emp.id] = existingForDate[emp.id] || 'present';
    });
    setRecords(init);
  }, [date, existingForDate, employees]);

  const setAll = (status: AttendanceStatus) => {
    const updated: Record<string, AttendanceStatus> = {};
    employees.forEach(emp => { updated[emp.id] = status; });
    setRecords(updated);
  };

  const handleSave = () => {
    const data = Object.entries(records).map(([employeeId, status]) => ({ employeeId, status }));
    setAttendanceForDate(date, data);
    toast({ title: 'Attendance saved', description: `${data.length} records saved for ${date}` });
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="page-title text-[28px] font-semibold">Attendance</h1>
          <p className="page-subtitle text-base">Mark daily attendance for all employees</p>
        </div>
        <div className="flex gap-2">
          {canEdit && <AttendanceImport onImported={() => setRefreshKey(k => k + 1)} />}
          {canEdit && (
            <Button onClick={handleSave} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full px-6 shadow-md">
              <Save className="h-4 w-4" /> Save Attendance
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-auto rounded-full" />
        {canEdit && (
          <div className="flex gap-2">
            {(['present', 'absent', 'half-day', 'leave'] as AttendanceStatus[]).map(s => (
              <Button key={s} variant="outline" size="sm" onClick={() => setAll(s)} className="capitalize text-xs rounded-full">
                All {s}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-5 py-4 font-medium text-muted-foreground">ID</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground">Employee</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground hidden md:table-cell">Department</th>
                <th className="text-left px-5 py-4 font-medium text-muted-foreground">Status</th>
              </tr>
            </thead>
            <tbody>
              {employees.map(emp => (
                <tr key={emp.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{emp.employeeId}</td>
                  <td className="px-5 py-3 font-medium text-foreground">{emp.fullName}</td>
                  <td className="px-5 py-3 text-muted-foreground hidden md:table-cell">{emp.department}</td>
                  <td className="px-5 py-3">
                    <Select
                      value={records[emp.id] || 'present'}
                      onValueChange={v => setRecords({ ...records, [emp.id]: v as AttendanceStatus })}
                      disabled={!canEdit}
                    >
                      <SelectTrigger className="w-32 rounded-md">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(['present', 'absent', 'half-day', 'leave'] as AttendanceStatus[]).map(s => (
                          <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Attendance;
