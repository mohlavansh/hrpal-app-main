import React, { useState, useMemo } from 'react';
import { getDepartments, addDepartment, updateDepartment, deleteDepartment, getEmployees } from '@/lib/store';
import { Department } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Plus, Pencil, Trash2, Users, Building2 } from 'lucide-react';

export function DepartmentEditor() {
    const [departments, setDepartments] = useState(getDepartments);
    const [employees] = useState(getEmployees);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingDept, setEditingDept] = useState<Department | null>(null);
    const [name, setName] = useState('');
    const [isActive, setIsActive] = useState(true);

    const deptStats = useMemo(() => {
        const stats: Record<string, number> = {};
        employees.forEach(emp => {
            stats[emp.department] = (stats[emp.department] || 0) + 1;
        });
        return stats;
    }, [employees]);

    const openAdd = () => {
        setEditingDept(null);
        setName('');
        setIsActive(true);
        setIsModalOpen(true);
    };

    const openEdit = (dept: Department) => {
        setEditingDept(dept);
        setName(dept.name);
        setIsActive(dept.isActive);
        setIsModalOpen(true);
    };

    const handleSave = () => {
        if (!name.trim()) {
            toast({ title: 'Error', description: 'Department name is required', variant: 'destructive' });
            return;
        }

        try {
            if (editingDept) {
                const updated = updateDepartment({ ...editingDept, name, isActive });
                setDepartments(updated);
                toast({ title: 'Success', description: 'Department updated successfully' });
            } else {
                const updated = addDepartment(name);
                setDepartments(updated);
                toast({ title: 'Success', description: 'Department added successfully' });
            }
            setIsModalOpen(false);
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        }
    };

    const handleDelete = (id: string) => {
        if (!confirm('Are you sure you want to delete this department?')) return;
        try {
            const updated = deleteDepartment(id);
            setDepartments(updated);
            toast({ title: 'Success', description: 'Department deleted successfully' });
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Building2 className="h-5 w-5 text-primary" />
                        Departments
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">Manage organizational departments and view employee distribution.</p>
                </div>
                <Button onClick={openAdd} className="gap-2 bg-primary hover:bg-primary/90 text-white rounded-full">
                    <Plus className="h-4 w-4" /> Add Department
                </Button>
            </div>

            <div className="liquid-glass-card border-none shadow-none rounded-xl border border-border overflow-hidden shadow-sm">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b border-border bg-muted/30">
                            <th className="text-left px-5 py-4 font-medium text-muted-foreground">Department Name</th>
                            <th className="text-center px-5 py-4 font-medium text-muted-foreground">Employees</th>
                            <th className="text-center px-5 py-4 font-medium text-muted-foreground">Status</th>
                            <th className="text-right px-5 py-4 font-medium text-muted-foreground">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {departments.map(dept => (
                            <tr key={dept.id} className="border-b border-border/50 last:border-0 hover:bg-muted/10 transition-colors">
                                <td className="px-5 py-3 font-medium text-foreground">{dept.name}</td>
                                <td className="px-5 py-3 text-center">
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/5 text-primary border border-primary/10">
                                        <Users className="h-3.5 w-3.5" />
                                        <span className="font-bold">{deptStats[dept.name] || 0}</span>
                                    </div>
                                </td>
                                <td className="px-5 py-3 text-center">
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${dept.isActive
                                            ? 'bg-[#e6f4ea] text-[#137333] border-[#ceead6]'
                                            : 'bg-muted text-muted-foreground border-border'
                                        }`}>
                                        {dept.isActive ? 'Active' : 'Deactivated'}
                                    </span>
                                </td>
                                <td className="px-5 py-3">
                                    <div className="flex gap-1 justify-end">
                                        <button onClick={() => openEdit(dept)} className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Edit">
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button onClick={() => handleDelete(dept.id)} className="p-2 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editingDept ? 'Edit Department' : 'Add New Department'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="dept-name">Department Name</Label>
                            <Input
                                id="dept-name"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="e.g. Finance, Engineering"
                            />
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-border p-3">
                            <div className="space-y-0.5">
                                <Label>Active Status</Label>
                                <p className="text-xs text-muted-foreground font-normal">Inactive departments won't show in employee forms.</p>
                            </div>
                            <Switch checked={isActive} onCheckedChange={setIsActive} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} className="bg-primary text-white hover:bg-primary/90">
                            {editingDept ? 'Update' : 'Create'} Department
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
