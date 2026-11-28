import { createClient } from "@supabase/supabase-js";
import { env } from "./env";
import { secureStorage } from "./secureStorage";

const supabaseUrl = env.supabaseUrl || "https://placeholder-project.supabase.co";
const supabaseAnonKey = env.supabaseAnonKey || "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
