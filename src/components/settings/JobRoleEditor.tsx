import React, { useState, useMemo } from 'react';
import { getDepartments, getJobRoles, addJobRole, updateJobRole, deleteJobRole, getEmployees } from '@/lib/store';
import { JobRole, Department } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2, Briefcase, Wallet, Clock, ShieldCheck, Landmark } from 'lucide-react';

export function JobRoleEditor() {
    const [departments] = useState(getDepartments);
    const [jobRoles, setJobRoles] = useState(getJobRoles);
    const [employees] = useState(getEmployees);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<JobRole | null>(null);

    // Form State
    const [name, setName] = useState('');
    const [departmentId, setDepartmentId] = useState('');
    const [defaultSalary, setDefaultSalary] = useState(0);
    const [isOvertimeEligible, setIsOvertimeEligible] = useState(true);
    const [isPfApplicable, setIsPfApplicable] = useState(true);
    const [isEsiApplicable, setIsEsiApplicable] = useState(true);
    const [isActive, setIsActive] = useState(true);

    const getDeptName = (id: string) => departments.find(d => d.id === id)?.name || 'Unknown';

    const roleStats = useMemo(() => {
        const stats: Record<string, number> = {};
        employees.forEach(emp => {
            stats[emp.role] = (stats[emp.role] || 0) + 1;
        });
        return stats;
    }, [employees]);

    const openAdd = () => {
        setEditingRole(null);
        setName('');
        setDepartmentId(departments[0]?.id || '');
        setDefaultSalary(25000);
        setIsOvertimeEligible(true);
        setIsPfApplicable(true);
        setIsEsiApplicable(true);
        setIsActive(true);
        setIsModalOpen(true);
    };

    const openEdit = (role: JobRole) => {
        setEditingRole(role);
        setName(role.name);
        setDepartmentId(role.departmentId);
        setDefaultSalary(role.defaultSalary);
        setIsOvertimeEligible(role.isOvertimeEligible);
        setIsPfApplicable(role.isPfApplicable);
        setIsEsiApplicable(role.isEsiApplicable);
        setIsActive(role.isActive);
        setIsModalOpen(true);
    };

    const handleSave = () => {
        if (!name.trim() || !departmentId) {
            toast({ title: 'Error', description: 'Name and Department are required', variant: 'destructive' });
            return;
        }

        const roleData = {
            name,
            departmentId,
            defaultSalary,
            isOvertimeEligible,
            isPfApplicable,
            isEsiApplicable,
            isActive
        };

        try {
            if (editingRole) {
                const updated = updateJobRole({ ...editingRole, ...roleData });
                setJobRoles(updated);
                toast({ title: 'Success', description: 'Job role updated successfully' });
            } else {
                const updated = addJobRole(roleData);
                setJobRoles(updated);
                toast({ title: 'Success', description: 'Job role added successfully' });
            }
            setIsModalOpen(false);
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        }
    };

    const handleDelete = (id: string) => {
        if (!confirm('Are you sure you want to delete this job role?')) return;
        try {
            const updated = deleteJobRole(id);
            setJobRoles(updated);
            toast({ title: 'Success', description: 'Job role deleted successfully' });
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Briefcase className="h-5 w-5 text-primary" />
                        Job Roles
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">Manage positions, their departments, and default salary settings.</p>
                </div>
                <Button onClick={openAdd} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full">
                    <Plus className="h-4 w-4" /> Add Role
                </Button>
            </div>

            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border bg-muted/30">
                                <th className="text-left px-5 py-4 font-medium text-muted-foreground">Title</th>
                                <th className="text-left px-5 py-4 font-medium text-muted-foreground">Department</th>
                                <th className="text-right px-5 py-4 font-medium text-muted-foreground">Default Salary</th>
                                <th className="text-center px-5 py-4 font-medium text-muted-foreground">Rules</th>
                                <th className="text-center px-5 py-4 font-medium text-muted-foreground">Status</th>
                                <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {jobRoles.map(role => (
                                <tr key={role.id} className="border-b border-border/50 last:border-0 hover:bg-muted/10 transition-colors">
                                    <td className="px-5 py-3 font-medium text-foreground">{role.name}</td>
                                    <td className="px-5 py-3 text-muted-foreground">{getDeptName(role.departmentId)}</td>
                                    <td className="px-5 py-3 text-right font-bold text-primary">₹{role.defaultSalary.toLocaleString()}</td>
                                    <td className="px-5 py-3 text-center">
                                        <div className="flex justify-center gap-1.5">
                                            {role.isOvertimeEligible && <span title="Overtime Eligible"><Clock className="h-3.5 w-3.5 text-warning" /></span>}
                                            {role.isPfApplicable && <span title="PF Applicable"><ShieldCheck className="h-3.5 w-3.5 text-primary" /></span>}
                                            {role.isEsiApplicable && <span title="ESI Applicable"><Landmark className="h-3.5 w-3.5 text-destructive" /></span>}
                                        </div>
                                    </td>
                                    <td className="px-5 py-3 text-center">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${role.isActive
                                            ? 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]'
                                            : 'bg-muted text-muted-foreground border-border'
                                            }`}>
                                            {role.isActive ? 'Active' : 'Deactivated'}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3 text-right">
                                        <div className="flex gap-1 justify-end">
                                            <button onClick={() => openEdit(role)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Edit">
                                                <Pencil className="h-4 w-4" />
                                            </button>
                                            <button onClick={() => handleDelete(role.id)} className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editingRole ? 'Edit Job Role' : 'Add New Job Role'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Role Title</Label>
                            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Senior Associate" />
                        </div>

                        <div className="space-y-2">
                            <Label>Department</Label>
                            <Select value={departmentId} onValueChange={setDepartmentId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Department" />
                                </SelectTrigger>
                                <SelectContent>
                                    {departments.filter(d => d.isActive).map(d => (
                                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Default Basic Salary (₹)</Label>
                                <Input type="number" value={defaultSalary} onChange={e => setDefaultSalary(Number(e.target.value))} />
                            </div>
                            <div className="space-y-2">
                                <Label>Overtime Eligible</Label>
                                <div className="flex items-center h-10">
                                    <Switch checked={isOvertimeEligible} onCheckedChange={setIsOvertimeEligible} />
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2">
                            <div className="flex items-center justify-between rounded-lg border border-border p-2 px-3">
                                <Label className="text-xs">PF Applicability</Label>
                                <Switch checked={isPfApplicable} onCheckedChange={setIsPfApplicable} />
                            </div>
                            <div className="flex items-center justify-between rounded-lg border border-border p-2 px-3">
                                <Label className="text-xs">ESI Applicability</Label>
                                <Switch checked={isEsiApplicable} onCheckedChange={setIsEsiApplicable} />
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-border p-3 mt-2">
                            <div className="space-y-0.5">
                                <Label>Active Status</Label>
                                <p className="text-xs text-muted-foreground font-normal">Only active roles appear in onboarding.</p>
                            </div>
                            <Switch checked={isActive} onCheckedChange={setIsActive} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} className="bg-primary text-white hover:bg-primary/90">
                            {editingRole ? 'Update' : 'Create'} Job Role
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
