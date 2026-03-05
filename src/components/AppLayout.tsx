import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { DEFAULT_PERMISSIONS, AppPermission } from '@/types';
import { usePermissions } from '@/contexts/PermissionsContext';
import { getPayrollRuns, getNotifications, markNotificationsRead, getOrgSettings } from '@/lib/store';
import { useTheme } from 'next-themes';
import {
  User,
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  FileBarChart,
  Settings,
  LogOut,
  Menu as MenuIcon,
  Bell,
  Search,
  AlertTriangle,
  Building2,
  Sun,
  Moon
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { HRChatAssistant } from './HRChatAssistant';
import { motion } from 'framer-motion';

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: null },
  { label: 'Employees', path: '/employees', icon: Users, permission: 'employees.view' },
  { label: 'Attendance', path: '/attendance', icon: CalendarCheck, permission: 'attendance.view' },
  { label: 'Payroll', path: '/payroll', icon: Wallet, permission: 'payroll.view' },
  { label: 'Reports', path: '/reports', icon: FileBarChart, permission: 'payroll.view' }, // Reports currently tied to payroll view
  { label: 'Settings', path: '/settings', icon: Settings, permission: 'settings.view' },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? saved === 'true' : true;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('sidebarOpen', String(sidebarOpen));
  }, [sidebarOpen]);
  const { theme, setTheme } = useTheme();
  const [verifyPopupOpen, setVerifyPopupOpen] = useState(false);
  const [pendingMonths, setPendingMonths] = useState<string[]>([]);

  // UFC verification popup - must be before early return
  useEffect(() => {
    if (!user || user.role !== 'ufc') return;
    const shown = sessionStorage.getItem('ufc_verify_popup_shown');
    if (shown) return;

    const runs = getPayrollRuns();
    const pending = runs.filter(r => r.status === 'pending_verification').map(r => r.month);
    if (pending.length > 0) {
      setPendingMonths(pending);
      setVerifyPopupOpen(true);
      sessionStorage.setItem('ufc_verify_popup_shown', 'true');
    }
  }, [user]);

  // Apply Theme Color
  useEffect(() => {
    const orgSettings = getOrgSettings();
    const themeColor = orgSettings.themeColor || 'blue';
    document.documentElement.setAttribute('data-theme', themeColor);
  }, []);

  // Handle resizing effect for sidebar
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
      }
      // If window gets larger, we don't force it open to respect user preference
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!user) return null;

  const { hasPermission } = usePermissions();
  const visibleNav = NAV_ITEMS.filter(
    item => item.permission === null || hasPermission(item.permission as AppPermission)
  );

  // Badge count for nav and bell
  const pendingCount = user.role === 'ufc'
    ? getPayrollRuns().filter(r => r.status === 'pending_verification').length
    : 0;

  const notifications = getNotifications();
  const unreadNotifsCount = notifications.filter(n => !n.read).length;
  const totalBadgeCount = pendingCount + unreadNotifsCount;

  const handleLogout = () => {
    localStorage.removeItem('hr_tp_verified_until_hr');
    localStorage.removeItem('hr_tp_verified_until_ufc');
    logout();
    navigate('/login');
  };

  const handleVerifyClick = () => {
    setVerifyPopupOpen(false);
    navigate('/payroll');
  };

  return (
    <div className="flex h-screen overflow-hidden apple-mesh-bg bg-background/30 text-foreground font-sans">

      {/* Top App Bar (Premium Apple Style) */}
      <header className="fixed top-4 left-4 right-4 h-16 liquid-glass z-50 flex items-center px-6 justify-between rounded-2xl">
        <div className="flex items-center gap-4">
          <button
            className="p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground"
            onClick={() => {
              if (window.innerWidth < 1024) {
                setMobileMenuOpen(true);
              } else {
                setSidebarOpen(!sidebarOpen);
              }
            }}
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-primary rounded flex items-center justify-center text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-[22px] tracking-tight text-muted-foreground ml-1 font-semibold">
              Hotel <span className="font-semibold text-foreground dark:text-gray-200">Payroll</span>
            </span>
          </div>
        </div>

        {/* Global Search box mimic */}
        <div className="hidden md:flex items-center bg-muted/50 border border-transparent hover:border-border transition-colors rounded-lg px-4 py-2 w-full max-w-2xl mx-6 focus-within:liquid-glass-card border-none shadow-none focus-within:border-primary/50 focus-within:shadow-md">
          <Search className="h-4 w-4 text-muted-foreground mr-3" />
          <input
            type="text"
            placeholder="Search resources, employees, and reports"
            className="bg-transparent border-none outline-none w-full text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex items-center gap-2 lg:gap-4 shrink-0">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="hidden sm:flex p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground focus:outline-none"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          <Popover onOpenChange={(open) => { if (!open) markNotificationsRead(); }}>
            <PopoverTrigger asChild>
              <button className="hidden sm:flex p-2 rounded-full hover:bg-muted transition-colors text-muted-foreground relative focus:outline-none" title="Notifications">
                <Bell className="h-5 w-5" />
                {totalBadgeCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive"></span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0 overflow-hidden rounded-xl border-border shadow-md">
              <div className="bg-muted/50 px-4 py-3 border-b border-border flex justify-between items-center">
                <h3 className="font-semibold text-foreground">Notifications</h3>
                {unreadNotifsCount > 0 && <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">{unreadNotifsCount} new</span>}
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {pendingCount > 0 && (
                  <div className="flex flex-col border-b border-border/50">
                    {getPayrollRuns().filter(r => r.status === 'pending_verification').map(r => (
                      <button
                        key={r.month}
                        onClick={() => {
                          setVerifyPopupOpen(false);
                          navigate('/payroll');
                        }}
                        className="flex flex-col text-left px-4 py-3 bg-warning/10 hover:bg-warning/20 transition-colors border-b border-border/50 last:border-0"
                      >
                        <span className="text-sm font-medium text-warning">Action Required: Verify {r.month}</span>
                        <span className="text-xs text-muted-foreground mt-1">Submitted by {r.submittedBy}</span>
                      </button>
                    ))}
                  </div>
                )}
                {notifications.length > 0 ? (
                  <div className="flex flex-col">
                    {notifications.map(n => (
                      <div key={n.id} className={`flex flex-col text-left px-4 py-3 hover:bg-muted/50 transition-colors border-b border-border/50 last:border-0 ${!n.read ? 'bg-muted/30' : ''}`}>
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-sm font-medium text-foreground">{n.title}</span>
                          <span className="text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">{n.message}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  pendingCount === 0 && (
                    <div className="px-4 py-8 text-center text-muted-foreground flex flex-col items-center justify-center">
                      <Bell className="h-8 w-8 opacity-20 mb-2" />
                      <p className="text-sm">You're all caught up!</p>
                    </div>
                  )
                )}
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <div className="h-8 w-8 rounded-full bg-success text-white flex items-center justify-center text-sm font-medium border-2 border-transparent cursor-pointer hover:border-success/50 transition-all shadow-sm" title={user.name}>
                {user.name.charAt(0).toUpperCase()}
              </div>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-5 border-border shadow-md rounded-2xl">
              <div className="flex flex-col items-center text-center">
                <div className="h-16 w-16 rounded-full bg-success text-white flex items-center justify-center text-2xl font-medium mb-3 shadow-sm">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <h3 className="font-semibold text-lg text-foreground">{user.name}</h3>
                <p className="text-sm text-muted-foreground capitalize mb-4">
                  {user.role === 'ufc' ? 'UFC Board Member' : user.role === 'hr' ? 'HR Administrator' : user.role}
                </p>
                <div className="w-full border-t border-border pt-4 space-y-2">
                  <button
                    onClick={() => navigate('/profile')}
                    className="w-full flex items-center justify-center gap-2 text-primary hover:bg-primary/10 transition-colors p-2.5 rounded-xl text-sm font-medium"
                  >
                    <User className="h-4 w-4" /> View Profile
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 text-destructive hover:bg-destructive/10 transition-colors p-2.5 rounded-xl text-sm font-medium"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </header>

      {/* Main Layout Area */}
      <div className="flex flex-1 pt-24 h-full w-full px-4 gap-4 pb-4">

        {/* Mobile Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Side Navigation Drawer */}
        <motion.aside
          initial={false}
          animate={{
            width: sidebarOpen ? 256 : (window.innerWidth < 1024 ? 0 : 80),
            x: mobileMenuOpen || window.innerWidth >= 1024 ? 0 : -300
          }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={`fixed lg:sticky top-0 left-0 h-[calc(100vh-7rem)] liquid-glass shrink-0 z-50 flex flex-col justify-between overflow-hidden rounded-2xl`}
        >
          <nav className="flex-1 overflow-y-auto py-3 space-y-1">
            {visibleNav.map(item => {
              const isActive = location.pathname === item.path;
              const showBadge = item.path === '/payroll' && pendingCount > 0;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`sidebar-link relative group ${isActive ? 'sidebar-link-active' : ''}`}
                  title={!sidebarOpen ? item.label : undefined}
                >
                  <item.icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
                  {sidebarOpen && <span className={`ml-1 tracking-wide ${isActive ? 'text-primary-foreground font-semibold' : 'text-foreground'}`}>{item.label}</span>}

                  {showBadge && sidebarOpen && (
                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold bg-destructive text-white">
                      {pendingCount}
                    </span>
                  )}
                  {showBadge && !sidebarOpen && (
                    <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive"></span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className={`p-3 border-t border-border ${!sidebarOpen && 'flex justify-center'}`}>
            <button
              onClick={handleLogout}
              className={`flex items-center text-muted-foreground hover:text-foreground transition-colors p-2 rounded-full hover:bg-muted ${sidebarOpen ? 'w-full gap-3 px-3' : ''}`}
              title="Sign out"
            >
              <LogOut className="h-5 w-5" />
              {sidebarOpen && <span className="text-sm font-medium">Sign out</span>}
            </button>
          </div>
        </motion.aside>

        {/* Page Content Container */}
        <main className="flex-1 overflow-y-auto bg-transparent rounded-2xl w-full">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="w-full h-full"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* UFC Verification Popup */}
      <Dialog open={verifyPopupOpen} onOpenChange={setVerifyPopupOpen}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-semibold font-medium">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Salary Verification Required
            </DialogTitle>
          </DialogHeader>
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              {pendingMonths.length === 1
                ? `Salary for ${new Date(pendingMonths[0] + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} has been created and is pending your verification.`
                : `${pendingMonths.length} months of salary are pending your verification.`
              }
            </p>
            <Button onClick={handleVerifyClick} className="w-full gap-2 rounded-full">
              Review Payroll
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <HRChatAssistant />
    </div>
  );
}
