import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qobfinwvapyknbjmtlid.supabase.co';
const supabaseKey = 'sb_publishable_-jLrBcMMD6F7hTagTfFd3w_rByHu0ws'; 

export const supabase = createClient(supabaseUrl, supabaseKey);