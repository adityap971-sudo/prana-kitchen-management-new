import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = import.meta.env;
export const configReady = Boolean(
  VITE_SUPABASE_URL &&
  VITE_SUPABASE_PUBLISHABLE_KEY &&
  !VITE_SUPABASE_PUBLISHABLE_KEY.includes('ISI_')
);

export const supabase = configReady
  ? createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    })
  : null;
