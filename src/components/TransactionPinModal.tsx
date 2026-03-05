import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Lock, AlertTriangle } from 'lucide-react';
import { getSecuritySettings } from '@/lib/store';
import { useAuth } from '@/contexts/AuthContext';

interface TransactionPinModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess: () => void;
    actionName?: string;
}

export function TransactionPinModal({ open, onOpenChange, onSuccess, actionName = 'this action' }: TransactionPinModalProps) {
    const { user } = useAuth();
    const roleKey = user?.role || 'hr';
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [lockoutTime, setLockoutTime] = useState<number | null>(null);

    useEffect(() => {
        if (open) {
            setPin('');
            setError('');
            checkLockout();
        }
    }, [open]);

    const checkLockout = () => {
        const lockedUntil = localStorage.getItem(`hr_tp_lockout_until_${roleKey}`);
        if (lockedUntil) {
            const until = parseInt(lockedUntil, 10);
            if (Date.now() < until) {
                setLockoutTime(until);
            } else {
                localStorage.removeItem(`hr_tp_lockout_until_${roleKey}`);
                localStorage.removeItem(`hr_tp_attempts_${roleKey}`);
                setLockoutTime(null);
            }
        }
    };

    // Update lockout countdown if locked
    const [timeLeft, setTimeLeft] = useState(0);
    useEffect(() => {
        if (!lockoutTime) return;
        const interval = setInterval(() => {
            const remaining = Math.max(0, Math.ceil((lockoutTime - Date.now()) / 1000));
            setTimeLeft(remaining);
            if (remaining === 0) {
                checkLockout();
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [lockoutTime]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (lockoutTime) return;

        if (pin.length !== 6) {
            setError('PIN must be 6 digits');
            return;
        }

        const { tpHash } = getSecuritySettings(roleKey);

        // In a real app we would hash the input and compare.
        // Here we just compare the plain strings as we are using "tpHash" to store the PIN directly for this UI demo.
        if (pin === tpHash) {
            // Success
            localStorage.removeItem(`hr_tp_attempts_${roleKey}`);
            // Cache success for 5 minutes
            localStorage.setItem(`hr_tp_verified_until_${roleKey}`, (Date.now() + 5 * 60 * 1000).toString());
            onOpenChange(false);
            onSuccess();
        } else {
            // Failure
            setPin('');
            const attempts = parseInt(localStorage.getItem(`hr_tp_attempts_${roleKey}`) || '0', 10) + 1;
            localStorage.setItem(`hr_tp_attempts_${roleKey}`, attempts.toString());

            if (attempts >= 3) {
                const until = Date.now() + 15 * 60 * 1000;
                localStorage.setItem(`hr_tp_lockout_until_${roleKey}`, until.toString());
                setLockoutTime(until);
                setError('Maximum attempts reached.');
            } else {
                setError(`Incorrect PIN. ${3 - attempts} attempts remaining.`);
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-sm sm:max-w-[400px]">
                <DialogHeader>
                    <div className="mx-auto bg-primary/10 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                        <Lock className="h-6 w-6 text-primary" />
                    </div>
                    <DialogTitle className="text-center text-xl">Transaction PIN Required</DialogTitle>
                </DialogHeader>

                <div className="px-2 py-4">
                    {lockoutTime ? (
                        <div className="text-center space-y-4">
                            <AlertTriangle className="h-12 w-12 text-destructive mx-auto" />
                            <p className="text-destructive font-medium">Too many failed attempts</p>
                            <p className="text-sm text-muted-foreground">
                                Please try again in {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')} minutes.
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="text-center text-sm text-muted-foreground">
                                Please enter your 6-digit PIN to authorize {actionName}.
                            </div>

                            <div className="space-y-2">
                                <Input
                                    type="password"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={6}
                                    value={pin}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(/[^0-9]/g, '');
                                        setPin(val);
                                        setError('');
                                    }}
                                    className="text-center text-2xl tracking-[0.5em] font-mono h-14"
                                    placeholder="••••••"
                                    autoFocus
                                />
                                {error && <p className="text-sm text-destructive text-center">{error}</p>}
                            </div>

                            <div className="flex gap-3 justify-end pt-2">
                                <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" className="flex-1" disabled={pin.length !== 6}>
                                    Verify
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
