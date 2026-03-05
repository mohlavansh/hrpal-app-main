import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getEmployees, getAttendance, getNotifications } from '@/lib/store';
import { Users, UserCheck, UserX, PlusCircle, CalendarCheck, Banknote, BellRing, Cake, ChevronRight, Activity, FileBarChart, Filter, Clock, Percent } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Cell } from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { motion, Variants } from 'framer-motion';

// Animation variants
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } }
};

const Dashboard = () => {
  const navigate = useNavigate();
  const employees = useMemo(() => getEmployees(), []);
  const attendance = useMemo(() => getAttendance(), []);
  const allNotifications = useMemo(() => getNotifications(), []);
  const notifications = useMemo(() => allNotifications.slice(0, 5), [allNotifications]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [realAttendance, setRealAttendance] = useState<{ employeeId: string, timestamp: string }[]>([]);

  useEffect(() => {
    fetch('/api/attendance?limit=2000')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.length > 0) {
          setRealAttendance(data.data.map((d: any) => ({
            employeeId: d.employee_id,
            timestamp: d.timestamp
          })));
        }
      })
      .catch(e => console.error("Biometric API offline or no data", e));
  }, []);

  const activeEmployees = employees.filter(e => e.status === 'active');
  const today = new Date().toISOString().split('T')[0];
  const todayAtt = attendance.filter(a => a.date === today);
  const presentToday = todayAtt.filter(a => a.status === 'present' || a.status === 'half-day').length;
  const absentToday = todayAtt.filter(a => a.status === 'absent').length;

  const hrStats = [
    { label: 'Total Employees', value: activeEmployees.length, icon: Users, color: 'bg-primary/10 text-primary' },
    { label: 'Present Today', value: presentToday, icon: UserCheck, color: 'bg-success/10 text-success' },
    { label: 'Absent Today', value: absentToday, icon: UserX, color: 'bg-destructive/10 text-destructive' },
  ];

  const [timeRange, setTimeRange] = useState('7days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [empFilter, setEmpFilter] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [viewMode, setViewMode] = useState('present');

  const uniqueDepartments = useMemo(() => Array.from(new Set(activeEmployees.map(e => e.department))), [activeEmployees]);

  const attTrend = useMemo(() => {
    let startDate = new Date();
    let endDate = new Date();

    if (timeRange === '7days') {
      startDate.setDate(endDate.getDate() - 6);
    } else if (timeRange === '30days') {
      startDate.setDate(endDate.getDate() - 29);
    } else if (timeRange === 'thisMonth') {
      startDate = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    } else if (timeRange === 'custom' && customStart && customEnd) {
      startDate = new Date(customStart);
      endDate = new Date(customEnd);
    }

    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    const filteredEmps = activeEmployees.filter(e => {
      const matchDept = deptFilter === 'all' || e.department === deptFilter;
      const matchEmp = empFilter === 'all' || e.id === empFilter;
      const mockShift = ['morning', 'evening', 'night'][e.id.charCodeAt(0) % 3];
      const matchShift = shiftFilter === 'all' || mockShift === shiftFilter;
      return matchDept && matchEmp && matchShift;
    });
    const validEmpIds = new Set(filteredEmps.map(e => e.id));

    const days: { date: string; present: number; absent: number; late: number; percentage: number }[] = [];
    const diffDays = (endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24);

    let current = new Date(startDate);
    while (current <= endDate) {
      const d = current;
      const ds = d.toISOString().split('T')[0];

      let presentCount = 0;
      let absentCount = 0;

      if (realAttendance.length > 0) {
        // If we have any real biometric logs, prioritize them over mock data
        const logsForDay = realAttendance.filter(a => a.timestamp.startsWith(ds) && validEmpIds.has(a.employeeId));
        const presentEmpIds = new Set(logsForDay.map(a => a.employeeId));
        presentCount = presentEmpIds.size;
        absentCount = filteredEmps.length - presentCount;
      } else {
        // Fallback to mock data
        const dayAtt = attendance.filter(a => a.date === ds && validEmpIds.has(a.employeeId));
        presentCount = dayAtt.filter(a => a.status === 'present' || a.status === 'half-day').length;
        absentCount = dayAtt.filter(a => a.status === 'absent').length;
      }

      const totalCount = filteredEmps.length;
      const lateCount = Math.floor(presentCount * 0.1); // Mock 10% late
      const percentage = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0;

      let dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (diffDays <= 7) dateLabel = d.toLocaleDateString('en-US', { weekday: 'short' });

      days.push({ date: dateLabel, present: presentCount, absent: absentCount, late: lateCount, percentage });
      current.setDate(current.getDate() + 1);
    }
    return days;
  }, [attendance, realAttendance, activeEmployees, timeRange, customStart, customEnd, deptFilter, empFilter, shiftFilter]);

  const trendKpis = useMemo(() => {
    if (attTrend.length === 0) return { avgAtt: 0, totalLate: 0, avgPct: 0 };
    const sums = attTrend.reduce((acc, curr) => ({
      present: acc.present + curr.present,
      late: acc.late + curr.late,
      pct: acc.pct + curr.percentage
    }), { present: 0, late: 0, pct: 0 });

    return {
      avgAtt: Math.round(sums.present / attTrend.length),
      totalLate: sums.late,
      avgPct: Math.round(sums.pct / attTrend.length)
    };
  }, [attTrend]);

  let chartDataKey = 'present';
  let chartColor = '#34a853';
  if (viewMode === 'absent') { chartDataKey = 'absent'; chartColor = '#ea4335'; }
  else if (viewMode === 'late') { chartDataKey = 'late'; chartColor = '#fbbc04'; }
  else if (viewMode === 'percentage') { chartDataKey = 'percentage'; chartColor = '#1a73e8'; }

  const deptData = useMemo(() => {
    const map: Record<string, number> = {};
    activeEmployees.forEach(e => { map[e.department] = (map[e.department] || 0) + 1; });
    return Object.entries(map).map(([dept, count]) => ({
      dept: dept.length > 12 ? dept.slice(0, 12) + '…' : dept,
      count
    }));
  }, [activeEmployees]);

  const upcomingBirthdays = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeEmployees.filter(e => {
      if (!e.dateOfBirth) return false;
      const birthMonth = parseInt(e.dateOfBirth.split('-')[1], 10);
      return birthMonth === currentMonth;
    }).sort((a, b) => {
      const dayA = parseInt(a.dateOfBirth!.split('-')[2], 10);
      const dayB = parseInt(b.dateOfBirth!.split('-')[2], 10);
      return dayA - dayB;
    }).slice(0, 3);
  }, [activeEmployees]);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title text-[32px] font-semibold font-semibold tracking-tight">Welcome Back</h1>
          <p className="page-subtitle text-lg text-muted-foreground">Here's what's happening at your hotel today.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-3 py-1 bg-background shadow-sm border-border flex gap-2 items-center">
            <div className="h-2 w-2 rounded-full bg-success animate-pulse"></div>
            <span className="text-xs font-medium">System Online</span>
          </Badge>
        </div>
      </div>

      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {hrStats.map(s => (
          <div key={s.label} className="stat-card group relative overflow-hidden">
            <div className={`absolute top-0 right-0 h-1 w-full ${s.color.split(' ')[1].replace('text-', 'bg-')} opacity-80 backdrop-blur-sm z-10`}></div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">{s.label}</p>
                <p className="text-4xl font-semibold font-bold text-foreground mt-2">{s.value}</p>
              </div>
              <div className={`h-14 w-14 rounded-2xl flex items-center justify-center ${s.color} transition-transform group-hover:scale-110`}>
                <s.icon className="h-7 w-7" />
              </div>
            </div>
          </div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Charts Area */}
        <div className="lg:col-span-2 space-y-8">
          <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="stat-card flex flex-col p-6 overflow-hidden">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between mb-6 gap-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <Activity className="h-5 w-5 text-primary" />
                    Attendance Trend
                  </h3>
                  <p className="text-xs text-muted-foreground">Analyze your workforce presence over time.</p>
                </div>

                {/* Advanced Filters */}
                <div className="flex flex-wrap items-center gap-2 bg-muted/40 border rounded-lg p-1.5 w-full xl:w-auto">
                  <Select value={timeRange} onValueChange={setTimeRange}>
                    <SelectTrigger className="h-8 text-xs border-none bg-transparent shadow-none w-[110px] focus:ring-0"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7days">Last 7 Days</SelectItem>
                      <SelectItem value="30days">Last 30 Days</SelectItem>
                      <SelectItem value="thisMonth">This Month</SelectItem>
                      <SelectItem value="custom">Custom Range</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="w-[1px] h-4 bg-border hidden sm:block"></div>

                  <Select value={deptFilter} onValueChange={setDeptFilter}>
                    <SelectTrigger className="h-8 text-xs border-none bg-transparent shadow-none w-[105px] focus:ring-0">
                      <div className="flex items-center gap-1.5"><Filter className="h-3 w-3" /> <SelectValue /></div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Depts</SelectItem>
                      {uniqueDepartments.map(d => <SelectItem key={`dept-${d}`} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <div className="w-[1px] h-4 bg-border hidden sm:block"></div>

                  <Select value={empFilter} onValueChange={setEmpFilter}>
                    <SelectTrigger className="h-8 text-xs border-none bg-transparent shadow-none w-[105px] focus:ring-0">
                      <div className="flex items-center gap-1.5"><UserCheck className="h-3 w-3" /> <SelectValue /></div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Emps</SelectItem>
                      {activeEmployees.map(e => <SelectItem key={`emp-${e.id}`} value={e.id}>{e.fullName}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <div className="w-[1px] h-4 bg-border hidden sm:block"></div>

                  <Select value={shiftFilter} onValueChange={setShiftFilter}>
                    <SelectTrigger className="h-8 text-xs border-none bg-transparent shadow-none w-[95px] focus:ring-0">
                      <div className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> <SelectValue /></div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Shifts</SelectItem>
                      <SelectItem value="morning">Morning</SelectItem>
                      <SelectItem value="evening">Evening</SelectItem>
                      <SelectItem value="night">Night</SelectItem>
                    </SelectContent>
                  </Select>

                  <div className="w-[1px] h-4 bg-border hidden xl:block"></div>

                  <Select value={viewMode} onValueChange={setViewMode}>
                    <SelectTrigger className="h-8 text-xs border-none bg-transparent shadow-none w-[120px] focus:ring-0"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="present">Present Count</SelectItem>
                      <SelectItem value="absent">Absent Count</SelectItem>
                      <SelectItem value="late">Late Count</SelectItem>
                      <SelectItem value="percentage">Attendance %</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {timeRange === 'custom' && (
                <div className="flex gap-2 mb-4 animate-fade-in">
                  <Input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} className="h-8 text-xs w-auto" />
                  <Input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} className="h-8 text-xs w-auto" />
                </div>
              )}

              {/* KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <div className="bg-muted/40 border rounded-xl p-3 flex flex-col justify-center">
                  <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider mb-1 flex items-center gap-1"><Users className="h-3 w-3" /> Avg Attendance</p>
                  <p className="text-xl font-semibold font-bold text-foreground">{trendKpis.avgAtt}</p>
                </div>
                <div className="bg-muted/40 border rounded-xl p-3 flex flex-col justify-center">
                  <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider mb-1 flex items-center gap-1"><Clock className="h-3 w-3" /> Total Late</p>
                  <p className="text-xl font-semibold font-bold text-warning">{trendKpis.totalLate}</p>
                </div>
                <div className="bg-muted/40 border rounded-xl p-3 flex flex-col justify-center">
                  <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider mb-1 flex items-center gap-1"><Percent className="h-3 w-3" /> Attendance %</p>
                  <p className="text-xl font-semibold font-bold text-primary">{trendKpis.avgPct}%</p>
                </div>
              </div>

              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={attTrend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dy={10} />
                    <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} dx={-10} domain={viewMode === 'percentage' ? [0, 100] : ['auto', 'auto']} />
                    <Tooltip contentStyle={{ borderRadius: '16px', border: '1px solid rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.6)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }} />
                    <Line type="monotone" dataKey={chartDataKey} name={chartDataKey.charAt(0).toUpperCase() + chartDataKey.slice(1)} stroke={chartColor} strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: chartColor }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="stat-card flex flex-col p-6 overflow-hidden">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  Departments
                </h3>
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                    <XAxis dataKey="dept" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }} contentStyle={{ borderRadius: '16px', border: '1px solid rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.6)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }} />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={30} fill="hsl(var(--primary))">
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>

          {/* Quick Actions */}
          <motion.div variants={itemVariants} className="space-y-4">
            <h3 className="text-xl font-semibold font-semibold px-1">Quick Actions</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Add Employee', icon: PlusCircle, path: '/employees', color: 'text-primary bg-primary/10' },
                { label: 'Mark Attendance', icon: CalendarCheck, path: '/attendance', color: 'text-success bg-success/10' },
                { label: 'Run Payroll', icon: Banknote, path: '/payroll', color: 'text-warning bg-warning/10' },
                { label: 'View Reports', icon: FileBarChart, path: '/reports', color: 'text-accent bg-accent/10' },
              ].map(action => (
                <button
                  key={action.label}
                  onClick={() => navigate(action.path)}
                  className="flex flex-col items-center justify-center p-6 bg-card border shadow-sm rounded-xl hover:bg-muted/50 group transition-colors"
                >
                  <div className={`h-12 w-12 rounded-xl flex items-center justify-center mb-3 ${action.color} group-hover:scale-110 transition-transform`}>
                    <action.icon className="h-6 w-6" />
                  </div>
                  <span className="text-sm font-medium text-center">{action.label}</span>
                </button>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Sidebar widgets */}
        <motion.div variants={itemVariants} className="space-y-8">
          {/* Activity Feed */}
          <div className="stat-card p-6 h-fit">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <BellRing className="h-5 w-5 text-primary" />
                Recent Activity
              </h3>
            </div>
            <div className="space-y-5">
              {notifications.length > 0 ? notifications.map((n, i) => (
                <div key={n.id} className="flex gap-4 relative group cursor-default">
                  {i !== notifications.length - 1 && (
                    <div className="absolute left-[13px] top-8 bottom-0 w-[2px] bg-border/80"></div>
                  )}
                  <div className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 z-10 
                    ${n.type === 'payroll' ? 'bg-warning/20 text-warning' :
                      n.type === 'employee' ? 'bg-primary/20 text-primary' :
                        'bg-success/20 text-success'}`}
                  >
                    <div className="h-2 w-2 rounded-full bg-current"></div>
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">{n.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1 flex items-center gap-1 uppercase tracking-wider font-bold">
                      {new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })} • {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              )) : (
                <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
              )}
            </div>
            <Button variant="ghost" className="w-full mt-6 text-primary text-xs font-semibold group flex items-center justify-center gap-1 hover:bg-primary/10" onClick={() => setHistoryOpen(true)}>
              View All History <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </Button>
          </div>

          {/* Upcoming Birthdays */}
          <div className="stat-card p-6 h-fit bg-gradient-to-br from-white/10 to-accent/10 dark:from-white/5 dark:to-accent/5">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Cake className="h-5 w-5 text-accent" />
                Birthdays this Month
              </h3>
            </div>
            <div className="space-y-4">
              {upcomingBirthdays.length > 0 ? upcomingBirthdays.map(emp => (
                <div key={emp.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border hover:bg-muted/80 transition-all">
                  <div className="h-10 w-10 rounded-full bg-accent/10 text-accent flex items-center justify-center font-bold">
                    {emp.fullName.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">{emp.fullName}</p>
                    <p className="text-xs text-muted-foreground">{emp.department}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-accent">{new Date(emp.dateOfBirth!).toLocaleDateString([], { day: 'numeric', month: 'short' })}</p>
                  </div>
                </div>
              )) : (
                <div className="text-center py-6 border-2 border-dashed border-border/40 rounded-xl">
                  <Cake className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground font-medium">No birthdays this month</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div >

      {/* Activity History Modal */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-md rounded-2xl liquid-glass-card shadow-2xl overflow-hidden p-0 max-h-[85vh] flex flex-col">
          <DialogHeader className="p-6 pb-4 border-b border-white/10 dark:border-white/5 bg-background/50">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <BellRing className="h-5 w-5 text-primary" />
              Complete Activity History
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 overflow-y-auto overflow-x-hidden flex-1 space-y-5 custom-scrollbar">
            {allNotifications.length > 0 ? allNotifications.map((n, i) => (
              <div key={n.id} className="flex gap-4 relative group cursor-default">
                {i !== allNotifications.length - 1 && (
                  <div className="absolute left-[13px] top-8 bottom-0 w-[2px] bg-border/80"></div>
                )}
                <div className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 z-10 
                  ${n.type === 'payroll' ? 'bg-warning/20 text-warning' :
                    n.type === 'employee' ? 'bg-primary/20 text-primary' :
                      'bg-success/20 text-success'}`}
                >
                  <div className="h-2 w-2 rounded-full bg-current"></div>
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">{n.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1 flex items-center gap-1 uppercase tracking-wider font-bold">
                    {new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} • {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            )) : (
              <p className="text-sm text-muted-foreground text-center py-8">No historical activity found.</p>
            )}
          </div>
          <div className="p-4 border-t border-white/10 dark:border-white/5 bg-background/50 flex justify-end">
            <Button variant="outline" onClick={() => setHistoryOpen(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div >
  );
};

export default Dashboard;
