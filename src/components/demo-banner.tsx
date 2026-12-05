"use client";
import { FlaskConical } from "lucide-react";
import { useStore } from "@/lib/store";

export function DemoBanner() {
  const { mode } = useStore();
  if (mode !== "demo") return null;
  return (
    <div className="bg-amber-50 text-amber-900 border-b border-amber-200 px-4 py-1.5 text-center text-xs">
      <FlaskConical className="mr-1 inline size-3.5" />
      Modo demo: los datos se guardan en este navegador. Configurá Supabase en <code>.env.local</code> para producción.
    </div>
  );
}
