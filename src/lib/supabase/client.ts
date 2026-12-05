import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** true si hay credenciales reales de Supabase; si no, la app funciona en modo demo local. */
export const isSupabaseConfigured =
  url.startsWith("https://") && !url.includes("TU-PROYECTO") && anonKey.length > 40 && !anonKey.includes("TU-ANON-KEY");

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) throw new Error("Supabase no está configurado (modo demo activo).");
  if (!client) client = createBrowserClient(url, anonKey);
  return client;
}
