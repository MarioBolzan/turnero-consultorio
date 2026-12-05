"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import { PageHeader } from "@/components/admin/admin-shell";
import { ConfirmDelete } from "@/components/shared/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export default function InsurancesPage() {
  const { data, upsert, remove } = useStore();
  const [name, setName] = React.useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (data.insurances.some((i) => i.name.toLowerCase() === name.trim().toLowerCase())) return toast.error("Ya existe.");
    await upsert("insurances", { id: newId(), name: name.trim(), active: true });
    setName("");
    toast.success("Cobertura agregada");
  }

  return (
    <>
      <PageHeader title="Obras sociales / Prepagas" description="Coberturas disponibles en la ficha del paciente. “Particular” siempre está disponible." />
      <form onSubmit={add} className="mb-4 flex max-w-md gap-2">
        <Input className="bg-white" placeholder="Nombre de la obra social o prepaga" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit"><Plus />Agregar</Button>
      </form>
      <div className="grid max-w-2xl divide-y rounded-xl border bg-white">
        {data.insurances.map((i) => {
          const count = data.patients.filter((p) => p.insurance_id === i.id).length;
          return (
            <div key={i.id} className="flex items-center gap-3 p-3">
              <Input className="max-w-xs border-transparent shadow-none hover:border-input" defaultValue={i.name} onBlur={(e) => e.target.value.trim() && e.target.value !== i.name && upsert("insurances", { ...i, name: e.target.value.trim() })} />
              <span className="text-muted-foreground flex-1 text-xs">{count} pacientes</span>
              <Switch checked={i.active} onCheckedChange={(v) => upsert("insurances", { ...i, active: v })} aria-label="Activa" />
              <ConfirmDelete onConfirm={async () => { if (count) return toast.error("Hay pacientes con esta cobertura. Desactivala."); await remove("insurances", i.id); }} />
            </div>
          );
        })}
      </div>
    </>
  );
}
