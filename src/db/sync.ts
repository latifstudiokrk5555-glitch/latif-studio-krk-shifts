import { db } from './dexie';
import { getSupabase, isSupabaseConfigured } from './supabase';
import { logActivity } from './dexie';

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  error: string | null;
}

type SyncListener = (state: SyncState) => void;
const listeners = new Set<SyncListener>();

let currentState: SyncState = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingCount: 0,
  lastSyncedAt: localStorage.getItem('lsk_last_synced'),
  error: null,
};

function updateState(partial: Partial<SyncState>) {
  currentState = { ...currentState, ...partial };
  listeners.forEach((l) => l(currentState));
}

export function subscribeSyncState(listener: SyncListener) {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export function getSyncState() {
  return currentState;
}

// Network status listeners
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    updateState({ isOnline: true });
    triggerSync();
  });
  window.addEventListener('offline', () => {
    updateState({ isOnline: false });
  });
}

export async function updatePendingCount() {
  try {
    const count = await db.sync_queue.count();
    updateState({ pendingCount: count });
  } catch {
    // ignore
  }
}

export async function triggerSync(): Promise<{ success: boolean; pushed: number; message: string }> {
  await updatePendingCount();
  if (!currentState.isOnline) {
    return { success: false, pushed: 0, message: 'Offline mode active' };
  }
  if (!isSupabaseConfigured()) {
    return { success: true, pushed: 0, message: 'Local storage active (Supabase not configured)' };
  }

  const supabase = getSupabase();
  if (!supabase) return { success: false, pushed: 0, message: 'Supabase client null' };

  updateState({ isSyncing: true, error: null });

  let pushedCount = 0;
  try {
    const queue = await db.sync_queue.orderBy('created_at').toArray();

    for (const item of queue) {
      const { table, op, payload, record_id } = item;

      if (op === 'create' || op === 'update') {
        const { error } = await supabase.from(table).upsert(payload as Record<string, unknown>);
        if (error) {
          console.error(`Sync error on ${table} ${op}:`, error);
          throw error;
        }
      } else if (op === 'delete') {
        const { error } = await supabase.from(table).delete().eq('id', record_id);
        if (error) {
          console.error(`Sync delete error on ${table}:`, error);
          throw error;
        }
      }
      await db.sync_queue.delete(item.id);
      pushedCount++;
    }

    // Now pull remote changes
    await pullRemoteTable('employees');
    await pullRemoteTable('shifts');
    await pullRemoteTable('assignments');
    await pullRemoteTable('assignment_employees');
    await pullRemoteTable('assignment_services');
    await pullRemoteTable('rate_cards');
    await pullRemoteTable('employee_payments');

    const now = new Date().toISOString();
    localStorage.setItem('lsk_last_synced', now);
    updateState({ isSyncing: false, pendingCount: 0, lastSyncedAt: now });
    await logActivity('SYNC', 'Database', `Synced ${pushedCount} items with Supabase`);
    return { success: true, pushed: pushedCount, message: 'Sync complete' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync failed';
    updateState({ isSyncing: false, error: msg });
    return { success: false, pushed: pushedCount, message: msg };
  }
}

async function pullRemoteTable(tableName: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  const { data, error } = await supabase.from(tableName).select('*');
  if (error || !data) return;

  const dexieTable = (db as unknown as Record<string, { bulkPut: (items: unknown[]) => Promise<unknown> }>)[tableName];
  if (dexieTable) {
    await dexieTable.bulkPut(data);
  }
}
