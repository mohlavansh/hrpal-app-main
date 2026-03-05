import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { AppPermission, UserRole } from '@/types';
import { getRolePermissions, saveRolePermissions } from '@/lib/store';
import { usePermissions } from '@/contexts/PermissionsContext';
import {
    ShieldCheck,
    Users,
    CalendarClock,
    Wallet,
    Settings as SettingsIcon,
    Save,
    RotateCcw
} from 'lucide-react';

interface PermissionMeta {
    id: AppPermission;
    label: string;
    category: 'payroll' | 'attendance' | 'employees' | 'settings';
}

const ALL_PERMISSIONS: PermissionMeta[] = [
    { id: 'payroll.view', label: 'View Payroll', category: 'payroll' },
    { id: 'payroll.create', label: 'Create Payroll', category: 'payroll' },
    { id: 'payroll.edit', label: 'Edit Drafts', category: 'payroll' },
    { id: 'payroll.process', label: 'Approve & Release', category: 'payroll' },
    { id: 'attendance.view', label: 'View Attendance', category: 'attendance' },
    { id: 'attendance.edit', label: 'Mark Attendance', category: 'attendance' },
    { id: 'employees.view', label: 'View Directory', category: 'employees' },
    { id: 'employees.add', label: 'Add Employee', category: 'employees' },
    { id: 'employees.edit', label: 'Edit Records', category: 'employees' },
    { id: 'employees.delete', label: 'Terminate/Delete', category: 'employees' },
    { id: 'settings.view', label: 'View Settings', category: 'settings' },
    { id: 'settings.edit', label: 'Modify Config', category: 'settings' },
];

const CATEGORY_ICONS = {
    payroll: Wallet,
    attendance: CalendarClock,
    employees: Users,
    settings: SettingsIcon,
};

const CATEGORY_LABELS = {
    payroll: 'Payroll Management',
    attendance: 'Time & Attendance',
    employees: 'Employee Directory',
    settings: 'System Configuration',
};

export function RolePermissionEditor() {
    const { refreshPermissions } = usePermissions();
    const [currentPermissions, setCurrentPermissions] = useState<Record<UserRole, AppPermission[]>>(getRolePermissions());
    const { toast } = useToast();

    const togglePermission = (role: UserRole, permissionId: AppPermission) => {
        setCurrentPermissions(prev => {
            const rolePerms = prev[role];
            const hasPerm = rolePerms.includes(permissionId);
            const newPerms = hasPerm
                ? rolePerms.filter(p => p !== permissionId)
                : [...rolePerms, permissionId];

            return { ...prev, [role]: newPerms };
        });
    };

    const handleSave = () => {
        saveRolePermissions(currentPermissions);
        refreshPermissions();
        toast({
            title: 'Permissions updated',
            description: 'Role-based access controls have been saved successfully.',
        });
    };

    const handleReset = () => {
        if (confirm('Are you sure you want to discard your unsaved changes?')) {
            setCurrentPermissions(getRolePermissions());
        }
    };

    const categories = ['payroll', 'attendance', 'employees', 'settings'] as const;

    return (
        <Card className="border-none shadow-none bg-transparent">
            <CardHeader className="px-0 pt-0">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="text-xl flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-primary" />
                            Role Permission Matrix
                        </CardTitle>
                        <CardDescription className="mt-1">
                            Configure granular access levels for HR and UFC roles.
                        </CardDescription>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleReset} className="gap-2">
                            <RotateCcw className="h-4 w-4" /> Reset
                        </Button>
                        <Button size="sm" onClick={handleSave} className="gap-2 bg-primary hover:bg-primary/90">
                            <Save className="h-4 w-4" /> Save Changes
                        </Button>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="px-0 overflow-hidden">
                <div className="rounded-xl border border-border liquid-glass-card border-none shadow-none overflow-hidden">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="w-[300px]">Permission Feature</TableHead>
                                <TableHead className="text-center font-semibold text-foreground">HR Admin</TableHead>
                                <TableHead className="text-center font-semibold text-foreground">UFC Board</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {categories.map(cat => (
                                <React.Fragment key={cat}>
                                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                                        <TableCell colSpan={3} className="py-2 px-4">
                                            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                {React.createElement(CATEGORY_ICONS[cat], { className: "h-3.5 w-3.5" })}
                                                {CATEGORY_LABELS[cat]}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                    {ALL_PERMISSIONS.filter(p => p.category === cat).map(perm => (
                                        <TableRow key={perm.id} className="hover:bg-muted/10">
                                            <TableCell className="font-medium text-sm pl-8">
                                                {perm.label}
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <div className="flex justify-center">
                                                    <Switch
                                                        checked={currentPermissions.hr.includes(perm.id)}
                                                        onCheckedChange={() => togglePermission('hr', perm.id)}
                                                        className="data-[state=checked]:bg-primary"
                                                    />
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                <div className="flex justify-center">
                                                    <Switch
                                                        checked={currentPermissions.ufc.includes(perm.id)}
                                                        onCheckedChange={() => togglePermission('ufc', perm.id)}
                                                        className="data-[state=checked]:bg-success"
                                                    />
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </React.Fragment>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}
