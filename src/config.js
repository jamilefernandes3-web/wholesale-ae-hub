// Public Supabase project settings. The publishable key is safe to ship in the
// browser: all data is protected by Row Level Security and login.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://YOUR-PROJECT.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'YOUR-PUBLISHABLE-KEY';
