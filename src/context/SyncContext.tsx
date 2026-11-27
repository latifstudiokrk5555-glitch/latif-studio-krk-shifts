import React, { createContext, useContext, useEffect, useSyncExternalStore } from 'react';
import {
  getSyncState,
  subscribeSyncState,
  triggerSync,
  updatePendingCount,
  SyncState,
} from '../db/sync';

interface SyncContextType {
  state: SyncState;
  syncNow: () => Promise<{ success: boolean; pushed: number; message: string }>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const state = useSyncExternalStore(subscribeSyncState, getSyncState, getSyncState);

  useEffect(() => {
    updatePendingCount();
    const interval = setInterval(() => {
      if (getSyncState().isOnline && getSyncState().pendingCount > 0) {
        triggerSync();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const syncNow = async () => {
    const result = await triggerSync();
    await updatePendingCount();
    return result;
  };

  return <SyncContext.Provider value={{ state, syncNow }}>{children}</SyncContext.Provider>;
};

export const useSync = () => {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
};
