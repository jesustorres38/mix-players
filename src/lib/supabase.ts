import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** null when the env vars are missing: the app then falls back to the static JSON. */
export const supabase = url && key ? createClient(url, key) : null
