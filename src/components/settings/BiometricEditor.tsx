import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Fingerprint, Plus, Server, Trash2, RefreshCw, Activity, CheckCircle, Clock } from 'lucide-react';

export function BiometricEditor() {
    const { toast } = useToast();
    const [device, setDevice] = useState<{ ip: string; port: number } | null>(null);
    const [logs, setLogs] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    // Form state
    const [isAdding, setIsAdding] = useState(false);
    const [ipInput, setIpInput] = useState('');
    const [portInput, setPortInput] = useState(4370);

    const [viewLogsOpen, setViewLogsOpen] = useState(false);

    useEffect(() => {
        fetchDeviceSettings();
    }, []);

    const fetchDeviceSettings = async () => {
        try {
            const res = await fetch('/api/settings/biometric');
            const data = await res.json();
            if (data.success && data.data.ip) {
                setDevice({ ip: data.data.ip, port: Number(data.data.port) });
            } else {
                setDevice(null);
            }
        } catch (e) {
            console.error("Failed to fetch device settings", e);
        }
    };

    const fetchLogs = async () => {
        try {
            const res = await fetch('/api/attendance?limit=50');
            const data = await res.json();
            if (data.success) {
                setLogs(data.data);
            }
        } catch (e) {
            console.error("Failed to fetch logs", e);
        }
    };

    const handleSave = async () => {
        if (!ipInput) {
            toast({ title: 'Validation Error', description: 'Please enter Device IP', variant: 'destructive' });
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch('/api/settings/biometric', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ip: ipInput, port: portInput })
            });
            const data = await res.json();
            if (data.success) {
                toast({ title: 'Device configuration saved', description: data.syncResult?.message || '' });
                if (!data.syncResult?.success) {
                    toast({ title: 'Connection Issue', description: 'Settings saved but could not connect to device. Ensure device is on the network and IP is correct.', variant: 'destructive' });
                }
                setDevice({ ip: ipInput, port: portInput });
                setIsAdding(false);
            } else {
                toast({ title: 'Error saving device', description: data.error, variant: 'destructive' });
            }
        } catch (e: any) {
            toast({ title: 'Network Error', description: e.message, variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async () => {
        try {
            await fetch('/api/settings/biometric', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ip: '', port: '' }) // Clearing settings
            });
            setDevice(null);
            toast({ title: `Device Configuration Removed` });
        } catch (e) {
            console.error(e);
        }
    };

    const handleForceSync = async () => {
        if (!device) return;
        setIsSyncing(true);
        toast({ title: `Syncing with device...`, description: `Connecting to ${device.ip}:${device.port}` });

        try {
            const res = await fetch('/api/attendance/sync', { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                toast({ title: 'Sync Complete', description: data.message });
            } else {
                toast({ title: 'Sync Failed', description: data.error, variant: 'destructive' });
            }
        } catch (e: any) {
            toast({ title: 'Sync Error', description: e.message, variant: 'destructive' });
        } finally {
            setIsSyncing(false);
        }
    };

    const openLogsModal = () => {
        setViewLogsOpen(true);
        fetchLogs();
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Fingerprint className="h-5 w-5 text-primary" />
                    Biometric Integration
                </CardTitle>
                <CardDescription>Connect ZKTeco / eSSL devices to auto-sync attendance punch logs.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">

                {/* Device List */}
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="text-lg font-semibold tracking-tight">Connected Device</h3>
                        {!device && !isAdding && (
                            <Button onClick={() => setIsAdding(true)} variant="outline" size="sm" className="gap-2">
                                <Plus className="h-4 w-4" /> Add Device
                            </Button>
                        )}
                    </div>

                    {!device && !isAdding && (
                        <div className="text-center p-8 border border-dashed border-border rounded-xl">
                            <Server className="h-8 w-8 mx-auto text-muted-foreground opacity-50 mb-3" />
                            <p className="text-sm text-muted-foreground mb-4">No biometric devices configured yet.</p>
                        </div>
                    )}

                    {device && (
                        <div className="liquid-glass-card border-none shadow-none border border-border/60 rounded-xl p-5 shadow-sm space-y-4 relative group max-w-md">
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                        <CheckCircle className="h-5 w-5 text-success" />
                                    </div>
                                    <div>
                                        <h4 className="font-semibold">ZKTeco Main Device</h4>
                                        <p className="text-xs text-muted-foreground">{device.ip}:{device.port}</p>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive opacity-0 group-hover:opacity-100 transition-opacity" onClick={handleDelete}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-lg border border-border/30">
                                <div className="flex items-center gap-1.5"><Activity className="h-3.5 w-3.5" /> TCP Network Sync</div>
                                <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Every 5m</div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <Button disabled={isSyncing} variant="secondary" size="sm" className="w-full gap-2 text-xs" onClick={handleForceSync}>
                                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} /> Force Sync
                                </Button>

                                <Dialog open={viewLogsOpen} onOpenChange={setViewLogsOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" size="sm" className="w-full text-xs" onClick={openLogsModal}>
                                            View Logs
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-xl max-h-[80vh] flex flex-col">
                                        <DialogHeader>
                                            <DialogTitle>Recent Sync Logs - API</DialogTitle>
                                        </DialogHeader>
                                        <div className="flex-1 overflow-y-auto space-y-2 mt-4 p-1">
                                            {logs.length === 0 ? (
                                                <p className="text-center text-sm text-muted-foreground p-8 border border-dashed rounded-lg">No logs found in database.</p>
                                            ) : (
                                                logs.map((log, i) => (
                                                    <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border text-sm">
                                                        <div className="flex items-center gap-3">
                                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/20 text-primary">
                                                                LOG
                                                            </span>
                                                            <div>
                                                                <span className="font-medium mr-2">Emp ID: {log.employee_id}</span>
                                                                <span className="text-muted-foreground text-xs">{new Date(log.timestamp).toLocaleString()}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </DialogContent>
                                </Dialog>
                            </div>
                        </div>
                    )}
                </div>

                {/* Add Device Form */}
                {isAdding && (
                    <div className="bg-muted/30 p-6 rounded-xl border border-border space-y-4 animate-in fade-in slide-in-from-top-4 max-w-md">
                        <h3 className="text-lg font-semibold tracking-tight border-b border-border pb-2">Configure ZKTeco Device</h3>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Device IP Address</Label>
                                <Input value={ipInput} onChange={e => setIpInput(e.target.value)} placeholder="192.168.1.201" />
                            </div>
                            <div className="space-y-2">
                                <Label>Port (Default: 4370)</Label>
                                <Input type="number" value={portInput} onChange={e => setPortInput(Number(e.target.value))} />
                            </div>
                        </div>

                        <div className="flex gap-2 justify-end pt-4 border-t border-border">
                            <Button variant="outline" onClick={() => setIsAdding(false)}>Cancel</Button>
                            <Button disabled={isLoading} onClick={handleSave}>
                                {isLoading ? 'Saving & Testing Connection...' : 'Save & Connect'}
                            </Button>
                        </div>
                    </div>
                )}

            </CardContent>
        </Card>
    );
}
