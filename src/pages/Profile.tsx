import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from 'next-themes';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
    getUserProfile, saveUserProfile,
    getUserSessions, logoutSession, logoutAllSessions,
    getSecuritySettings, saveSecuritySettings,
    getNotifications
} from '@/lib/store';
import {
    User, Shield, Laptop, Activity as ActivityIcon, Settings,
    Save, Lock, LogOut, CheckCircle, Smartphone, Globe, Clock,
    Sun, Moon, Monitor
} from 'lucide-react';

export default function ProfilePage() {
    const { user } = useAuth();
    const { theme, setTheme } = useTheme();
    const { toast } = useToast();
    const roleKey = user?.role || 'hr';

    // Profile State
    const [profile, setProfile] = useState(getUserProfile(roleKey));
    const [editingPhone, setEditingPhone] = useState(profile.phone || '');

    // Security State
    const [security, setSecurity] = useState(getSecuritySettings(roleKey));
    const [setTpDialogOpen, setSetTpDialogOpen] = useState(false);
    const [changeTpDialogOpen, setChangeTpDialogOpen] = useState(false);
    const [tpInput1, setTpInput1] = useState('');
    const [tpInput2, setTpInput2] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [tpError, setTpError] = useState('');

    // Sessions State
    const [sessions, setSessions] = useState(getUserSessions(roleKey));

    // Activity State
    const activities = getNotifications().slice(0, 10);

    function saveProfile() {
        const updated = { ...profile, phone: editingPhone };
        saveUserProfile(roleKey, updated);
        setProfile(updated);
        toast({ title: 'Profile updated' });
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
        const newSec = { ...security, tpEnabled: true, tpHash: tpInput1, lastTpChangeAt: new Date().toISOString() };
        saveSecuritySettings(roleKey, newSec);
        setSecurity(newSec);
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
        if (currentPassword !== 'password') { // Mock check
            setTpError('Incorrect password');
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
        const newSec = { ...security, tpHash: tpInput1, lastTpChangeAt: new Date().toISOString() };
        saveSecuritySettings(roleKey, newSec);
        setSecurity(newSec);
        setChangeTpDialogOpen(false);
        setTpInput1('');
        setTpInput2('');
        setCurrentPassword('');
        setTpError('');
        toast({ title: 'Transaction PIN changed successfully' });
    }

    function handleLogoutSession(id: string) {
        logoutSession(roleKey, id);
        setSessions(getUserSessions(roleKey));
        toast({ title: 'Session terminated' });
    }

    function handleLogoutAll() {
        logoutAllSessions(roleKey);
        setSessions([]);
        toast({ title: 'All other sessions terminated' });
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-6 pb-6 border-b border-border">
                <div className="relative group">
                    <Avatar className="h-24 w-24 border-4 border-background shadow-xl">
                        <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.name}`} />
                        <AvatarFallback className="text-2xl">{user?.name?.charAt(0)}</AvatarFallback>
                    </Avatar>
                </div>
                <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                        <h1 className="text-3xl font-bold tracking-tight text-foreground">{user?.name}</h1>
                        <Badge variant="secondary" className="px-3 py-0.5 rounded-full bg-primary/10 text-primary border-primary/20 capitalize font-medium">
                            {user?.role === 'ufc' ? 'UFC Board Member' : 'HR Administrator'}
                        </Badge>
                    </div>
                    <p className="text-muted-foreground flex items-center gap-2">
                        <Globe className="h-4 w-4" /> {user?.email}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                        <Clock className="h-3.5 w-3.5" /> Last login: {new Date(profile.lastLoginAt || '').toLocaleString()}
                    </p>
                </div>
            </div>

            <Tabs defaultValue="profile" className="space-y-6">
                <TabsList className="bg-muted/50 p-1 border border-border/50 rounded-xl w-full md:w-auto overflow-x-auto flex-nowrap justify-start">
                    <TabsTrigger value="profile" className="gap-2 px-4 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <User className="h-4 w-4" /> Profile
                    </TabsTrigger>
                    <TabsTrigger value="security" className="gap-2 px-4 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <Shield className="h-4 w-4" /> Security
                    </TabsTrigger>
                    <TabsTrigger value="sessions" className="gap-2 px-4 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <Laptop className="h-4 w-4" /> Sessions
                    </TabsTrigger>
                    <TabsTrigger value="activity" className="gap-2 px-4 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <ActivityIcon className="h-4 w-4" /> Activity
                    </TabsTrigger>
                    <TabsTrigger value="preferences" className="gap-2 px-4 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                        <Settings className="h-4 w-4" /> Preferences
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="profile">
                    <Card className="border-border/50 shadow-sm overflow-hidden">
                        <CardHeader className="bg-muted/30">
                            <CardTitle className="text-xl">Profile Details</CardTitle>
                            <CardDescription>Update your personal information and contact details</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2.5">
                                    <Label htmlFor="fullName" className="text-sm font-semibold">Full Name</Label>
                                    <Input id="fullName" value={user?.name} readOnly className="bg-muted cursor-not-allowed border-border/50" />
                                </div>
                                <div className="space-y-2.5">
                                    <Label htmlFor="email" className="text-sm font-semibold">Email Address</Label>
                                    <Input id="email" value={user?.email} readOnly className="bg-muted cursor-not-allowed border-border/50" />
                                </div>
                                <div className="space-y-2.5">
                                    <Label htmlFor="phone" className="text-sm font-semibold">Phone Number</Label>
                                    <Input
                                        id="phone"
                                        value={editingPhone}
                                        onChange={e => setEditingPhone(e.target.value)}
                                        placeholder="Enter phone number"
                                        className="border-border/50 focus:ring-primary/20"
                                    />
                                </div>
                                <div className="space-y-2.5">
                                    <Label className="text-sm font-semibold">Role Permissions</Label>
                                    <div className="flex gap-2 flex-wrap">
                                        <Badge variant="outline" className="rounded-full bg-background border-border/50">Employees</Badge>
                                        <Badge variant="outline" className="rounded-full bg-background border-border/50">Payroll</Badge>
                                        <Badge variant="outline" className="rounded-full bg-background border-border/50">Attendance</Badge>
                                        <Badge variant="outline" className="rounded-full bg-background border-border/50">Finance</Badge>
                                    </div>
                                </div>
                            </div>
                            <div className="pt-4 flex justify-end gap-3 border-t border-border/50">
                                <Button variant="outline" className="rounded-lg" onClick={() => setEditingPhone(profile.phone || '')}>Discard Changes</Button>
                                <Button className="rounded-lg gap-2" onClick={saveProfile}>
                                    <Save className="h-4 w-4" /> Save Changes
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="security">
                    <div className="grid gap-6">
                        <Card className="border-border/50 shadow-sm">
                            <CardHeader className="bg-muted/30">
                                <CardTitle className="text-xl">Security Status</CardTitle>
                                <CardDescription>Manage your authentication and authorization settings</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 space-y-6">
                                {/* Transaction PIN Section */}
                                <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-5 rounded-2xl border border-border/50 bg-background/50 hover:bg-background transition-colors gap-4">
                                    <div className="flex gap-4">
                                        <div className={`p-3 rounded-2xl ${security.tpEnabled ? 'bg-[#e6f4ea] text-[#137333]' : 'bg-muted text-muted-foreground'}`}>
                                            <Lock className="h-6 w-6" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-bold text-lg text-foreground">Transaction PIN</p>
                                                {security.tpEnabled ?
                                                    <Badge className="bg-[#e6f4ea] text-[#137333] hover:bg-[#e6f4ea] border-none text-[10px] uppercase font-bold tracking-wider rounded-md">Active</Badge>
                                                    : <Badge variant="secondary" className="text-[10px] uppercase font-bold tracking-wider rounded-md">Not Set</Badge>
                                                }
                                            </div>
                                            <p className="text-sm text-muted-foreground mt-0.5">
                                                Required for authorizing salary approvals and viewing sensitive data.
                                            </p>
                                            {security.lastTpChangeAt && (
                                                <p className="text-[10px] text-muted-foreground mt-1.5 uppercase tracking-tight">
                                                    Last changed: {new Date(security.lastTpChangeAt).toLocaleDateString()}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <Button
                                        variant={security.tpEnabled ? "outline" : "default"}
                                        className=" rounded-xl px-6 min-w-[120px]"
                                        onClick={() => {
                                            setSetTpDialogOpen(false);
                                            setChangeTpDialogOpen(false);
                                            setTpInput1('');
                                            setTpInput2('');
                                            setCurrentPassword('');
                                            setTpError('');
                                            if (security.tpEnabled) setChangeTpDialogOpen(true);
                                            else setSetTpDialogOpen(true);
                                        }}
                                    >
                                        {security.tpEnabled ? 'Change PIN' : 'Setup now'}
                                    </Button>
                                </div>

                                {/* Login Password (Mock) */}
                                <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-5 rounded-2xl border border-border/50 bg-background/50 hover:bg-background transition-colors gap-4">
                                    <div className="flex gap-4">
                                        <div className="p-3 rounded-2xl bg-[#e8f0fe] text-[#1a73e8]">
                                            <Shield className="h-6 w-6" />
                                        </div>
                                        <div>
                                            <p className="font-bold text-lg text-foreground">Login Password</p>
                                            <p className="text-sm text-muted-foreground mt-0.5">
                                                Keep your account safe by updating your password regularly.
                                            </p>
                                            <p className="text-[10px] text-muted-foreground mt-1.5 uppercase tracking-tight">
                                                Last changed: Never
                                            </p>
                                        </div>
                                    </div>
                                    <Button variant="outline" className="rounded-xl px-6 min-w-[120px]">Update</Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                <TabsContent value="sessions">
                    <Card className="border-border/50 shadow-sm">
                        <CardHeader className="bg-muted/30 flex flex-row items-center justify-between pb-4">
                            <div>
                                <CardTitle className="text-xl">Active Sessions</CardTitle>
                                <CardDescription>Devices currently logged into your account</CardDescription>
                            </div>
                            <Button variant="destructive" size="sm" className="rounded-lg h-9" onClick={handleLogoutAll}>Terminal All</Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-border/50">
                                {sessions.length > 0 ? sessions.map(s => (
                                    <div key={s.id} className="flex items-center justify-between p-5 hover:bg-muted/20 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2.5 rounded-xl bg-muted/50 text-muted-foreground">
                                                {s.device.toLowerCase().includes('iphone') ? <Smartphone className="h-5 w-5" /> : <Laptop className="h-5 w-5" />}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-foreground flex items-center gap-2">
                                                    {s.device}
                                                    {s.id === '1' && <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-none text-[9px] px-1.5 py-0">Current</Badge>}
                                                </p>
                                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
                                                    <span className="flex items-center gap-1.5"><Globe className="h-3 w-3" /> {s.ip}</span>
                                                    <span className="flex items-center gap-1.5"><Clock className="h-3 w-3" /> Logged in: {new Date(s.loginTime).toLocaleString()}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 rounded-lg h-8" onClick={() => handleLogoutSession(s.id)}>Logout</Button>
                                    </div>
                                )) : (
                                    <div className="p-8 text-center text-muted-foreground">No active sessions found.</div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="activity">
                    <Card className="border-border/50 shadow-sm">
                        <CardHeader className="bg-muted/30">
                            <CardTitle className="text-xl">Recent Activity</CardTitle>
                            <CardDescription>A log of your latest actions within the system</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="divide-y divide-border/50">
                                {activities.length > 0 ? activities.map(a => (
                                    <div key={a.id} className="flex items-start gap-4 p-5 hover:bg-muted/20 transition-colors">
                                        <div className={`p-2 rounded-full mt-0.5 ${a.type === 'payroll' ? 'bg-blue-100 text-blue-600' :
                                                a.type === 'employee' ? 'bg-purple-100 text-purple-600' :
                                                    'bg-gray-100 text-gray-600'
                                            }`}>
                                            <ActivityIcon className="h-4 w-4" />
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start gap-4">
                                                <p className="font-medium text-foreground text-sm">{a.title}</p>
                                                <span className="text-[10px] text-muted-foreground whitespace-nowrap bg-muted px-2 py-0.5 rounded-full">{new Date(a.createdAt).toLocaleString()}</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.message}</p>
                                        </div>
                                    </div>
                                )) : (
                                    <div className="p-8 text-center text-muted-foreground">No recent activity.</div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="preferences">
                    <Card className="border-border/50 shadow-sm">
                        <CardHeader className="bg-muted/30">
                            <CardTitle className="text-xl">System Preferences</CardTitle>
                            <CardDescription>Customize your application experience</CardDescription>
                        </CardHeader>
                        <CardContent className="p-6">
                            <div className="space-y-6">
                                <div>
                                    <h4 className="text-sm font-semibold mb-4 text-foreground/80">Theme Mode</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        {[
                                            { id: 'light', label: 'Light', icon: Sun, color: 'text-orange-500' },
                                            { id: 'dark', label: 'Dark', icon: Moon, color: 'text-indigo-400' },
                                            { id: 'system', label: 'System', icon: Monitor, color: 'text-gray-400' }
                                        ].map(opt => (
                                            <button
                                                key={opt.id}
                                                onClick={() => setTheme(opt.id)}
                                                className={`flex flex-col items-center gap-3 p-4 rounded-xl border transition-all ${theme === opt.id ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : 'border-border/50 bg-background hover:bg-muted/50'
                                                    }`}
                                            >
                                                <opt.icon className={`h-6 w-6 ${opt.color}`} />
                                                <span className="text-sm font-medium">{opt.label}</span>
                                                {theme === opt.id && <CheckCircle className="h-4 w-4 text-primary absolute top-2 right-2" />}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Set TP Dialog */}
            <Dialog open={setTpDialogOpen} onOpenChange={setSetTpDialogOpen}>
                <DialogContent className="max-w-sm rounded-2xl p-6">
                    <DialogHeader>
                        <div className="mx-auto bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                            <Lock className="h-6 w-6 text-primary" />
                        </div>
                        <DialogTitle className="text-center text-xl font-bold">Set Transaction PIN</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-5 py-4">
                        <p className="text-sm text-center text-muted-foreground px-2">Choose a secure 6-digit PIN to authorize sensitive actions like salary approvals.</p>
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">New PIN</Label>
                            <Input type="password" inputMode="numeric" maxLength={6} value={tpInput1} onChange={e => { setTpInput1(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center text-xl h-12 border-border/50" placeholder="••••••" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Confirm PIN</Label>
                            <Input type="password" inputMode="numeric" maxLength={6} value={tpInput2} onChange={e => { setTpInput2(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center text-xl h-12 border-border/50" placeholder="••••••" />
                        </div>
                        {tpError && <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive text-center font-medium">{tpError}</div>}
                    </div>
                    <div className="flex gap-3 pt-2">
                        <Button variant="outline" className="flex-1 rounded-xl h-11" onClick={() => setSetTpDialogOpen(false)}>Cancel</Button>
                        <Button className="flex-1 rounded-xl h-11" onClick={handleSetTp}>Save PIN</Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Change TP Dialog */}
            <Dialog open={changeTpDialogOpen} onOpenChange={setChangeTpDialogOpen}>
                <DialogContent className="max-w-sm rounded-2xl p-6">
                    <DialogHeader>
                        <div className="mx-auto bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                            <Shield className="h-6 w-6 text-primary" />
                        </div>
                        <DialogTitle className="text-center text-xl font-bold">Change Transaction PIN</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-5 py-4">
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Login Password</Label>
                            <Input type="password" value={currentPassword} onChange={e => { setCurrentPassword(e.target.value); setTpError(''); }} placeholder="Verification required" className="h-11 border-border/50" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">New PIN</Label>
                            <Input type="password" inputMode="numeric" maxLength={6} value={tpInput1} onChange={e => { setTpInput1(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center text-xl h-12 border-border/50" placeholder="••••••" />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Confirm New PIN</Label>
                            <Input type="password" inputMode="numeric" maxLength={6} value={tpInput2} onChange={e => { setTpInput2(e.target.value.replace(/\D/g, '')); setTpError(''); }} className="font-mono tracking-widest text-center text-xl h-12 border-border/50" placeholder="••••••" />
                        </div>
                        {tpError && <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-xl text-xs text-destructive text-center font-medium">{tpError}</div>}
                    </div>
                    <div className="flex gap-3 pt-2">
                        <Button variant="outline" className="flex-1 rounded-xl h-11" onClick={() => setChangeTpDialogOpen(false)}>Cancel</Button>
                        <Button className="flex-1 rounded-xl h-11" onClick={handleChangeTp}>Update PIN</Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}
