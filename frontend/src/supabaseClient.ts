import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://eihhgvlinatpdnbsxtvv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_RMqX5Q4SOrEVCG6BlUZ7jw_jnxG-Cop";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
