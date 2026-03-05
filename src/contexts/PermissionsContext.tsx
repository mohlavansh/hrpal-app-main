import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { AppPermission, UserRole } from '@/types';
import { getRolePermissions } from '@/lib/store';

interface PermissionsContextType {
    permissions: Record<UserRole, AppPermission[]>;
    hasPermission: (permission: AppPermission) => boolean;
    refreshPermissions: () => void;
}

const PermissionsContext = createContext<PermissionsContextType | undefined>(undefined);

export function PermissionsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const [permissions, setPermissions] = useState<Record<UserRole, AppPermission[]>>(getRolePermissions());

    const refreshPermissions = useCallback(() => {
        setPermissions(getRolePermissions());
    }, []);

    const hasPermission = useCallback((permission: AppPermission) => {
        if (!user) return false;
        const rolePerms = permissions[user.role];
        return rolePerms.includes(permission);
    }, [user, permissions]);

    // Sync permissions if they change in another tab/window
    useEffect(() => {
        const handleStorageChange = (e: StorageEvent) => {
            if (e.key?.includes('role_permissions')) {
                refreshPermissions();
            }
        };
        window.addEventListener('storage', handleStorageChange);
        return () => window.removeEventListener('storage', handleStorageChange);
    }, [refreshPermissions]);

    return (
        <PermissionsContext.Provider value={{ permissions, hasPermission, refreshPermissions }}>
            {children}
        </PermissionsContext.Provider>
    );
}

export function usePermissions() {
    const context = useContext(PermissionsContext);
    if (context === undefined) {
        throw new Error('usePermissions must be used within a PermissionsProvider');
    }
    return context;
}
