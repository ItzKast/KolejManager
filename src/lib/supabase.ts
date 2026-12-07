import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SyncConfig } from '@/types/inventory';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getEnvSupabaseCredentials(): { url: string; anonKey: string } {
  return {
    url: (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim(),
    anonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
  };
}

export function resolveSupabaseCredentials(config: SyncConfig): {
  url: string;
  anonKey: string;
  source: 'custom' | 'env' | 'none';
} {
  const customUrl = config.customSupabaseUrl.trim();
  const customKey = config.customSupabaseAnonKey.trim();

  if (customUrl && customKey) {
    return { url: customUrl, anonKey: customKey, source: 'custom' };
  }

  const env = getEnvSupabaseCredentials();
  if (env.url && env.anonKey) {
    return { url: env.url, anonKey: env.anonKey, source: 'env' };
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function getSupabaseClient(config: SyncConfig): SupabaseClient | null {
  const { url, anonKey } = resolveSupabaseCredentials(config);
  if (!url || !anonKey) return null;

  // Basic URL sanity check to prevent runtime throws on partial typing
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return null;
  }

  const cacheKey = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  cachedKey = cacheKey;
  return cachedClient;
}
