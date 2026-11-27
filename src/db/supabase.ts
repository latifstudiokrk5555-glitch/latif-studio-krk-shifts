import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Environment variables or local storage fallback
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || localStorage.getItem('lsk_supabase_url') || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || localStorage.getItem('lsk_supabase_key') || '';

export const isSupabaseConfigured = (): boolean => {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
};

let clientInstance: SupabaseClient | null = null;

export const getSupabase = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) return null;
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return clientInstance;
};

export const saveSupabaseCredentials = (url: string, key: string) => {
  localStorage.setItem('lsk_supabase_url', url.trim());
  localStorage.setItem('lsk_supabase_key', key.trim());
  clientInstance = null;
};
