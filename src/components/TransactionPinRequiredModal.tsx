import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TransactionPinRequiredModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function TransactionPinRequiredModal({ open, onOpenChange }: TransactionPinRequiredModalProps) {
    const navigate = useNavigate();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-sm sm:max-w-[400px]">
                <DialogHeader>
                    <div className="mx-auto bg-destructive/10 w-12 h-12 rounded-full flex items-center justify-center mb-4">
                        <AlertTriangle className="h-6 w-6 text-destructive" />
                    </div>
                    <DialogTitle className="text-center text-xl">Transaction PIN Required</DialogTitle>
                </DialogHeader>

                <div className="px-2 py-4 text-center space-y-4">
                    <p className="text-muted-foreground">
                        Please set your Transaction PIN to process salary actions.
                    </p>

                    <div className="pt-2">
                        <Button
                            className="w-full"
                            onClick={() => {
                                onOpenChange(false);
                                navigate('/settings');
                            }}
                        >
                            Go to Settings
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
