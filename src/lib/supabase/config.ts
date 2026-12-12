export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

  const isPlaceholderUrl =
    url.length === 0 || url.includes("YOUR_PROJECT_REF");
  const isPlaceholderKey =
    anonKey.length === 0 || anonKey.includes("YOUR_SUPABASE");

  return {
    url,
    anonKey,
    isConfigured: !isPlaceholderUrl && !isPlaceholderKey,
  };
}
