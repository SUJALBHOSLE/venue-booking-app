import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Supabase client configured for Session-Only storage:
 * - Uses window.sessionStorage (not persistent long-lived cookies)
 * - Auto-clears upon tab/browser closure or idle timeout
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'vdt_auth_session_token'
      }
    })
  : {
      from() {
        const emptyResult = Promise.resolve({ data: null, error: { message: 'Supabase is not configured' } });
        const builder = {
          select: () => builder,
          insert: () => builder,
          update: () => builder,
          upsert: () => builder,
          delete: () => builder,
          eq: () => builder,
          or: () => builder,
          order: () => builder,
          limit: () => builder,
          maybeSingle: () => emptyResult,
          then: (resolve, reject) => emptyResult.then(resolve, reject)
        };
        return builder;
      },
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        signOut: async () => ({ error: null })
      }
    };
