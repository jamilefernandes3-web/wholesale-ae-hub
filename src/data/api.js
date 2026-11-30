import { createSupabaseBackend } from './supabaseBackend.js';
import { createMemoryBackend } from './memoryBackend.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

const mode = import.meta.env.VITE_BACKEND || 'supabase';
export const api = mode === 'memory' ? createMemoryBackend() : createSupabaseBackend(SUPABASE_URL, SUPABASE_KEY);
