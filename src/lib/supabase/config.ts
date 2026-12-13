export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  isConfigured: boolean;
}

interface SupabaseEnvValues {
  url?: string;
  anonKey?: string;
  dataMode?: string;
}

export function getSupabaseEnvConfig(
  env: SupabaseEnvValues = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    dataMode: process.env.NEXT_PUBLIC_DATA_MODE,
  },
): SupabaseEnvConfig {
  const url = (env.url ?? "").trim();
  const anonKey = (env.anonKey ?? "").trim();

  const isPlaceholderUrl =
    url.length === 0 || url.includes("YOUR_PROJECT_REF");
  const isPlaceholderKey =
    anonKey.length === 0 || anonKey.includes("YOUR_SUPABASE");
  const isLiveMode = env.dataMode === "live";

  return {
    url,
    anonKey,
    isConfigured: isLiveMode && !isPlaceholderUrl && !isPlaceholderKey,
  };
}

export const PUBLIC_AUTH_PATHS = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
] as const;

export function isPublicAuthPath(pathname: string): boolean {
  return PUBLIC_AUTH_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}
