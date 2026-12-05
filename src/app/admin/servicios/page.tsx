"use client";
import * as React from "react";
import { Clock, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { Service } from "@/lib/types";
import { money } from "@/lib/format";
import { PageHeader } from "@/components/admin/admin-shell";
import { ConfirmDelete } from "@/components/shared/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function ServicesPage() {
  const { data, upsert, remove } = useStore();
  const [editing, setEditing] = React.useState<Service | null>(null);

  async function del(s: Service) {
    if (data.appointments.some((a) => a.service_id === s.id)) return toast.error("Tiene turnos asociados. Desactivalo en lugar de eliminarlo.");
    for (const p of data.professionals.filter((x) => x.service_ids.includes(s.id))) await upsert("professionals", { ...p, service_ids: p.service_ids.filter((x) => x !== s.id) });
    await remove("services", s.id);
    toast.success("Servicio eliminado");
  }

  return (
    <>
      <PageHeader title="Servicios / Prestaciones" description="Duración, precio orientativo y color identificatorio.">
        <Button onClick={() => setEditing({ id: newId(), name: "", specialty_id: data.specialties[0]?.id ?? "", duration_min: 30, price: 0, color: "#0d9488", description: "", active: true })}><Plus />Nuevo servicio</Button>
      </PageHeader>
      <div className="rounded-xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Servicio</TableHead>
              <TableHead className="hidden md:table-cell">Categoría</TableHead>
              <TableHead>Duración</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead className="hidden md:table-cell">Profesionales</TableHead>
              <TableHead>Activo</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.services.map((s) => (
              <TableRow key={s.id}>
                <TableCell><span className="inline-flex items-center gap-2 font-medium"><span className="size-2.5 rounded-full" style={{ background: s.color }} />{s.name}</span></TableCell>
                <TableCell className="hidden md:table-cell">{data.specialties.find((x) => x.id === s.specialty_id)?.name}</TableCell>
                <TableCell><span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{s.duration_min} min</span></TableCell>
                <TableCell>{money(s.price)}</TableCell>
                <TableCell className="hidden md:table-cell">{data.professionals.filter((p) => p.service_ids.includes(s.id)).length}</TableCell>
                <TableCell><Switch checked={s.active} onCheckedChange={(v) => upsert("services", { ...s, active: v })} /></TableCell>
                <TableCell className="text-right">
                  <Button size="icon-sm" variant="ghost" onClick={() => setEditing(s)} aria-label="Editar"><Pencil /></Button>
                  <ConfirmDelete onConfirm={() => del(s)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ServiceDialog key={editing?.id ?? "none"} service={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function ServiceDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const { data, upsert } = useStore();
  const [s, setS] = React.useState<Service | null>(service);
  if (!s) return null;
  const set = <K extends keyof Service>(k: K, v: Service[K]) => setS({ ...s, [k]: v });
  async function save() {
    if (!s) return;
    if (!s.name.trim() || s.duration_min < 5) return toast.error("Nombre y duración (mín. 5 min) son obligatorios.");
    await upsert("services", s);
    toast.success("Servicio guardado");
    onClose();
  }
  return (
    <Dialog open={!!service} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{data.services.some((x) => x.id === s.id) ? "Editar servicio" : "Nuevo servicio"}</DialogTitle></DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2"><Label>Nombre</Label><Input value={s.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="grid gap-2">
            <Label>Categoría / Especialidad</Label>
            <Select value={s.specialty_id} onValueChange={(v) => set("specialty_id", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{data.specialties.map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-2"><Label>Duración (min)</Label><Input type="number" min={5} step={5} value={s.duration_min} onChange={(e) => set("duration_min", Number(e.target.value))} /></div>
            <div className="grid gap-2"><Label>Precio</Label><Input type="number" min={0} value={s.price} onChange={(e) => set("price", Number(e.target.value))} /></div>
            <div className="grid gap-2"><Label>Color</Label><Input type="color" className="h-9 p-1" value={s.color} onChange={(e) => set("color", e.target.value)} /></div>
          </div>
          <div className="grid gap-2"><Label>Descripción</Label><Textarea value={s.description} onChange={(e) => set("description", e.target.value)} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancelar</Button><Button onClick={save}>Guardar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
