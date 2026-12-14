import { createClient } from '@supabase/supabase-js';

// Public Supabase URL and Publishable Key (safe for static browser / GitHub Pages builds)
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://nqhfvzevkwblohyqjpus.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_XAh77094WfwEhdHSEPrG4g_9srKlTeB';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
