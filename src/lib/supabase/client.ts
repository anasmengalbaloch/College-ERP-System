import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnvConfig } from "./config";

export function createSupabaseBrowserClient() {
  const { url, anonKey, isConfigured } = getSupabaseEnvConfig();
  if (!isConfigured) {
    throw new Error(
      "Supabase environment variables are not configured yet. Running in local demo mode.",
    );
  }
  return createBrowserClient(url, anonKey);
}
