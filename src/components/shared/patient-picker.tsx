"use client";
import * as React from "react";
import { Search, UserPlus, X } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Patient } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PatientFormDialog } from "./patient-form";
import { patientName } from "@/lib/format";

export function PatientPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { data } = useStore();
  const [q, setQ] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const selected = data.patients.find((p) => p.id === value) ?? null;

  const results = React.useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return data.patients
      .filter((p) => p.dni.includes(t) || `${p.first_name} ${p.last_name}`.toLowerCase().includes(t) || `${p.last_name} ${p.first_name}`.toLowerCase().includes(t))
      .slice(0, 6);
  }, [q, data.patients]);

  if (selected) {
    return (
      <div className="bg-accent flex items-center justify-between rounded-md border px-3 py-2 text-sm">
        <div>
          <div className="font-medium">{patientName(selected)}</div>
          <div className="text-muted-foreground text-xs">DNI {selected.dni} · {selected.phone}</div>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => onChange(null)} aria-label="Quitar paciente"><X /></Button>
      </div>
    );
  }

  const prefill: Patient | null = creating
    ? {
        id: crypto.randomUUID(),
        first_name: /^\d+$/.test(q.trim()) ? "" : q.trim().split(" ")[0] ?? "",
        last_name: /^\d+$/.test(q.trim()) ? "" : q.trim().split(" ").slice(1).join(" "),
        dni: /^\d+$/.test(q.trim()) ? q.trim() : "",
        birth_date: null, phone: "", email: null, insurance_id: null, member_number: null, allergies: null, notes: null, created_at: new Date().toISOString(),
      }
    : null;

  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
        <Input className="pl-9" placeholder="Buscar por DNI, nombre o apellido…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {results.length > 0 && (
        <div className="divide-y rounded-md border">
          {results.map((p) => (
            <button key={p.id} type="button" onClick={() => { onChange(p.id); setQ(""); }} className="hover:bg-accent flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm">
              <span>{patientName(p)}</span>
              <span className="text-muted-foreground text-xs">DNI {p.dni}</span>
            </button>
          ))}
        </div>
      )}
      {q.trim().length >= 2 && results.length === 0 && <p className="text-muted-foreground text-xs">Sin resultados.</p>}
      <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setCreating(true)}><UserPlus />Crear paciente rápido</Button>
      <PatientFormDialog open={creating} onOpenChange={setCreating} patient={prefill} quick onSaved={(p) => { onChange(p.id); setQ(""); }} />
    </div>
  );
}
