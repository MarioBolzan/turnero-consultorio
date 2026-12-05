"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { Specialty } from "@/lib/types";
import { PageHeader } from "@/components/admin/admin-shell";
import { ConfirmDelete } from "@/components/shared/confirm-button";
import { SpecialtyIcon, SPECIALTY_ICON_OPTIONS } from "@/components/specialty-icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export default function SpecialtiesPage() {
  const { data, upsert, remove } = useStore();
  const [s, setS] = React.useState<Specialty | null>(null);

  async function del(sp: Specialty) {
    if (data.services.some((x) => x.specialty_id === sp.id) || data.professionals.some((x) => x.specialty_id === sp.id)) return toast.error("Hay servicios o profesionales en esta especialidad.");
    await remove("specialties", sp.id);
    toast.success("Especialidad eliminada");
  }
  async function save() {
    if (!s?.name.trim()) return toast.error("El nombre es obligatorio.");
    await upsert("specialties", s);
    toast.success("Especialidad guardada");
    setS(null);
  }

  return (
    <>
      <PageHeader title="Especialidades / Rubros" description="Categorías que ve el paciente en el primer paso de la reserva.">
        <Button onClick={() => setS({ id: newId(), name: "", description: "", icon: "stethoscope" })}><Plus />Nueva especialidad</Button>
      </PageHeader>
      <div className="grid gap-3 md:grid-cols-2">
        {data.specialties.map((sp) => (
          <div key={sp.id} className="flex items-start gap-3 rounded-xl border bg-white p-4 shadow-xs">
            <div className="bg-accent text-primary grid size-10 place-items-center rounded-lg"><SpecialtyIcon name={sp.icon} className="size-5" /></div>
            <div className="flex-1">
              <div className="font-medium">{sp.name}</div>
              <div className="text-muted-foreground text-sm">{sp.description}</div>
              <div className="text-muted-foreground mt-1 text-xs">{data.services.filter((x) => x.specialty_id === sp.id).length} servicios · {data.professionals.filter((x) => x.specialty_id === sp.id).length} profesionales</div>
            </div>
            <Button size="icon-sm" variant="ghost" onClick={() => setS(sp)} aria-label="Editar"><Pencil /></Button>
            <ConfirmDelete onConfirm={() => del(sp)} />
          </div>
        ))}
      </div>
      <Dialog open={!!s} onOpenChange={(v) => !v && setS(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Especialidad</DialogTitle></DialogHeader>
          {s && (
            <div className="grid gap-4">
              <div className="grid gap-2"><Label>Nombre</Label><Input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></div>
              <div className="grid gap-2"><Label>Descripción</Label><Textarea value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} /></div>
              <div className="grid gap-2">
                <Label>Ícono</Label>
                <div className="flex flex-wrap gap-2">
                  {SPECIALTY_ICON_OPTIONS.map((ic) => (
                    <button key={ic} type="button" onClick={() => setS({ ...s, icon: ic })} className={cn("grid size-10 cursor-pointer place-items-center rounded-lg border", s.icon === ic ? "border-primary bg-accent text-primary" : "hover:bg-accent")}>
                      <SpecialtyIcon name={ic} className="size-5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setS(null)}>Cancelar</Button><Button onClick={save}>Guardar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
