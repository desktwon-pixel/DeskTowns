import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://jbdwunqqcwnviqxviwzh.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseKey) {
  console.warn('SUPABASE_KEY is not set in environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseKey || '');
