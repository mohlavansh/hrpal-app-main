import React, { useState, useCallback, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { getEmployees, getAttendance, bulkSetAttendance, addImportLog } from '@/lib/store';
import { AttendanceStatus, ImportLogEntry } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle2, X, Download, History } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ParsedRow {
  rowNum: number;
  employeeId: string;
  date: string;
  inTime: string;
  outTime: string;
  status: AttendanceStatus;
  autoMapped: boolean;
  valid: boolean;
  error: string;
  selected: boolean;
}

const VALID_STATUSES: Record<string, AttendanceStatus> = {
  present: 'present',
  absent: 'absent',
  'half day': 'half-day',
  'half-day': 'half-day',
  halfday: 'half-day',
  leave: 'leave',
};

function normalizeStatus(raw: string | undefined, inTime?: string, outTime?: string): { status: AttendanceStatus; autoMapped: boolean } {
  if (raw && raw.trim()) {
    const key = raw.trim().toLowerCase();
    if (VALID_STATUSES[key]) return { status: VALID_STATUSES[key], autoMapped: false };
  }
  // Auto-map based on in/out time
  if (inTime && inTime.trim() && outTime && outTime.trim()) return { status: 'present', autoMapped: true };
  return { status: 'absent', autoMapped: true };
}

function normalizeDate(raw: string | number | undefined): string {
  if (!raw) return '';
  if (typeof raw === 'number') {
    // Excel serial date
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  const s = String(raw).trim();
  // Try ISO
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  // Try DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  return '';
}

function findColumn(headers: string[], options: string[]): number {
  return headers.findIndex(h => options.some(o => h.toLowerCase().replace(/[^a-z]/g, '').includes(o)));
}

export function AttendanceImport({ onImported }: { onImported?: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const employees = useMemo(() => getEmployees(), []);
  const employeeMap = useMemo(() => {
    const m: Record<string, string> = {};
    employees.forEach(e => { m[e.employeeId.toLowerCase()] = e.id; });
    return m;
  }, [employees]);

  const canImport = user && user.role === 'hr';

  const parseFile = useCallback((file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        if (json.length < 2) {
          toast({ title: 'Empty file', description: 'No data rows found', variant: 'destructive' });
          return;
        }

        const headers = json[0].map((h: any) => String(h).trim());
        const colEmpId = findColumn(headers, ['employeeid', 'empid', 'id']);
        const colDate = findColumn(headers, ['date']);
        const colInTime = findColumn(headers, ['intime', 'checkin', 'clockin', 'timein']);
        const colOutTime = findColumn(headers, ['outtime', 'checkout', 'clockout', 'timeout']);
        const colStatus = findColumn(headers, ['status']);

        if (colEmpId < 0) {
          toast({ title: 'Missing column', description: 'Employee ID column not found', variant: 'destructive' });
          return;
        }
        if (colDate < 0) {
          toast({ title: 'Missing column', description: 'Date column not found', variant: 'destructive' });
          return;
        }

        const existing = getAttendance();
        const parsed: ParsedRow[] = [];

        for (let i = 1; i < json.length; i++) {
          const row = json[i];
          const rawEmpId = String(row[colEmpId] || '').trim();
          const rawDate = normalizeDate(row[colDate]);
          const rawInTime = colInTime >= 0 ? String(row[colInTime] || '').trim() : '';
          const rawOutTime = colOutTime >= 0 ? String(row[colOutTime] || '').trim() : '';
          const rawStatus = colStatus >= 0 ? String(row[colStatus] || '').trim() : '';

          if (!rawEmpId && !rawDate) continue; // skip empty rows

          const { status, autoMapped } = normalizeStatus(rawStatus, rawInTime, rawOutTime);
          const internalId = employeeMap[rawEmpId.toLowerCase()];
          const isDuplicate = internalId ? existing.some(a => a.employeeId === internalId && a.date === rawDate) : false;

          let error = '';
          let valid = true;
          if (!internalId) { error = 'Employee not found'; valid = false; }
          else if (!rawDate) { error = 'Invalid date'; valid = false; }
          else if (isDuplicate) { error = 'Duplicate record (will overwrite)'; valid = true; }

          parsed.push({
            rowNum: i + 1,
            employeeId: rawEmpId,
            date: rawDate,
            inTime: rawInTime,
            outTime: rawOutTime,
            status,
            autoMapped,
            valid,
            error,
            selected: valid,
          });
        }

        setRows(parsed);
        if (parsed.length === 0) {
          toast({ title: 'No data', description: 'No valid rows found in file', variant: 'destructive' });
        }
      } catch (err) {
        toast({ title: 'Parse error', description: 'Could not read the file', variant: 'destructive' });
      }
    };
    reader.readAsArrayBuffer(file);
  }, [employeeMap]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }, [parseFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    e.target.value = '';
  }, [parseFile]);

  const toggleRow = (idx: number) => {
    setRows(prev => prev.map((r, i) => i === idx ? { ...r, selected: !r.selected } : r));
  };

  const toggleAll = () => {
    const validRows = rows.filter(r => r.valid);
    const allSelected = validRows.every(r => r.selected);
    setRows(prev => prev.map(r => r.valid ? { ...r, selected: !allSelected } : r));
  };

  const selectedRows = rows.filter(r => r.selected && r.valid);
  const invalidRows = rows.filter(r => !r.valid);

  const handleImport = () => {
    if (selectedRows.length === 0) return;

    const records = selectedRows.map(r => ({
      employeeId: employeeMap[r.employeeId.toLowerCase()],
      date: r.date,
      status: r.status,
    }));

    bulkSetAttendance(records);

    const log: ImportLogEntry = {
      id: Date.now().toString(),
      fileName,
      importedAt: new Date().toISOString(),
      importedBy: user?.name || 'Unknown',
      totalRows: rows.length,
      successRows: selectedRows.length,
      failedRows: invalidRows.length,
      date: new Date().toISOString().split('T')[0],
      failures: invalidRows.map(r => ({ row: r.rowNum, employeeId: r.employeeId, reason: r.error })),
    };
    addImportLog(log);

    toast({
      title: 'Import complete',
      description: `${selectedRows.length} records imported, ${invalidRows.length} failed`,
    });

    setRows([]);
    setFileName('');
    setOpen(false);
    onImported?.();
  };

  const resetState = () => {
    setRows([]);
    setFileName('');
    setShowHistory(false);
  };

  if (!canImport) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetState(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Upload className="h-4 w-4" /> Import Attendance
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-accent" />
            {showHistory ? 'Import History' : 'Import Attendance from File'}
          </DialogTitle>
        </DialogHeader>

        {showHistory ? (
          <ImportHistory onBack={() => setShowHistory(false)} />
        ) : rows.length === 0 ? (
          <div className="space-y-4">
            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
                dragOver ? 'border-accent bg-accent/5' : 'border-border hover:border-muted-foreground'
              }`}
              onClick={() => document.getElementById('att-file-input')?.click()}
            >
              <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Drag & drop your file here</p>
              <p className="text-xs text-muted-foreground mt-1">or click to browse</p>
              <p className="text-xs text-muted-foreground mt-3">Supports: Excel (.xlsx), CSV (.csv)</p>
              <input
                id="att-file-input"
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileInput}
              />
            </div>

            {/* Expected format */}
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-xs font-semibold text-foreground mb-2">Expected Columns:</p>
              <div className="flex flex-wrap gap-2">
                {['Employee ID *', 'Date *', 'In Time', 'Out Time', 'Status'].map(c => (
                  <Badge key={c} variant="secondary" className="text-xs">{c}</Badge>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                * Required. If Status is missing, it's auto-mapped: In/Out times → Present, otherwise → Absent.
              </p>
            </div>

            <div className="flex justify-end">
              <Button variant="ghost" size="sm" className="gap-2" onClick={() => setShowHistory(true)}>
                <History className="h-4 w-4" /> View Import History
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 space-y-3">
            {/* Summary */}
            <div className="flex flex-wrap gap-3 items-center">
              <Badge variant="secondary" className="gap-1">
                <FileSpreadsheet className="h-3 w-3" /> {fileName}
              </Badge>
              <Badge variant="secondary">{rows.length} rows</Badge>
              <Badge className="bg-success/10 text-success border-success/20">{selectedRows.length} selected</Badge>
              {invalidRows.length > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="h-3 w-3" /> {invalidRows.length} invalid
                </Badge>
              )}
              <Button variant="ghost" size="sm" onClick={resetState} className="ml-auto gap-1">
                <X className="h-3 w-3" /> Clear
              </Button>
            </div>

            {/* Table */}
            <ScrollArea className="flex-1 border border-border rounded-lg">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
                  <tr className="border-b border-border">
                    <th className="px-3 py-2 text-left w-10">
                      <Checkbox
                        checked={rows.filter(r => r.valid).every(r => r.selected)}
                        onCheckedChange={toggleAll}
                      />
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Row</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Employee ID</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">In</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Out</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Status</th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Validation</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-border last:border-0 transition-colors ${
                        !row.valid ? 'bg-destructive/5' : row.selected ? 'bg-success/5' : ''
                      }`}
                    >
                      <td className="px-3 py-2">
                        <Checkbox
                          checked={row.selected}
                          disabled={!row.valid}
                          onCheckedChange={() => toggleRow(idx)}
                        />
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground font-mono">{row.rowNum}</td>
                      <td className="px-3 py-2 font-medium text-foreground">{row.employeeId}</td>
                      <td className="px-3 py-2 text-foreground">{row.date}</td>
                      <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">{row.inTime || '—'}</td>
                      <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">{row.outTime || '—'}</td>
                      <td className="px-3 py-2">
                        <Badge variant="secondary" className="text-xs capitalize">
                          {row.status}
                          {row.autoMapped && <span className="ml-1 opacity-60">(auto)</span>}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        {row.valid ? (
                          row.error ? (
                            <span className="text-xs text-warning flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> {row.error}
                            </span>
                          ) : (
                            <span className="text-xs text-success flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> OK
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-destructive flex items-center gap-1">
                            <X className="h-3 w-3" /> {row.error}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>

            {/* Actions */}
            <div className="flex gap-2 justify-end pt-2 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setShowHistory(true)} className="mr-auto gap-1">
                <History className="h-4 w-4" /> History
              </Button>
              <Button variant="outline" size="sm" onClick={resetState}>Cancel</Button>
              <Button
                size="sm"
                onClick={handleImport}
                disabled={selectedRows.length === 0}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Import {selectedRows.length} Records
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ImportHistory({ onBack }: { onBack: () => void }) {
  const [logs] = useState(() => {
    const saved = localStorage.getItem('hr_import_logs');
    return saved ? JSON.parse(saved) : [];
  });

  return (
    <div className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
        ← Back to Import
      </Button>
      {logs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">No import history yet.</p>
      ) : (
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-2">
            {logs.map((log: ImportLogEntry) => (
              <div key={log.id} className="bg-muted/50 rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">{log.fileName}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.importedAt).toLocaleString()}
                  </span>
                </div>
                <div className="flex gap-2 text-xs">
                  <span className="text-muted-foreground">By: {log.importedBy}</span>
                  <Badge variant="secondary" className="text-xs">{log.totalRows} total</Badge>
                  <Badge className="bg-success/10 text-success border-success/20 text-xs">{log.successRows} success</Badge>
                  {log.failedRows > 0 && (
                    <Badge variant="destructive" className="text-xs">{log.failedRows} failed</Badge>
                  )}
                </div>
                {log.failures.length > 0 && (
                  <div className="mt-2 text-xs text-destructive space-y-0.5">
                    {log.failures.slice(0, 3).map((f, i) => (
                      <p key={i}>Row {f.row}: {f.employeeId} — {f.reason}</p>
                    ))}
                    {log.failures.length > 3 && (
                      <p className="text-muted-foreground">+{log.failures.length - 3} more</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
