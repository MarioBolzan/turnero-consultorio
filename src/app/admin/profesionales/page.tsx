"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { Professional } from "@/lib/types";
import { WEEKDAYS_SHORT } from "@/lib/time";
import { proName } from "@/lib/format";
import { PageHeader } from "@/components/admin/admin-shell";
import { ScheduleEditor, BlocksEditor } from "@/components/shared/schedule-editor";
import { ConfirmDelete } from "@/components/shared/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function emptyPro(specialty: string): Professional {
  return { id: newId(), title: "", first_name: "", last_name: "", specialty_id: specialty, license: "", bio: "", phone: "", email: "", color: "#0d9488", service_ids: [], active: true };
}

export default function ProfessionalsPage() {
  const { data, upsert, remove } = useStore();
  const [editing, setEditing] = React.useState<Professional | null>(null);

  async function del(p: Professional) {
    if (data.appointments.some((a) => a.professional_id === p.id)) return toast.error("Tiene turnos asociados. Desactivalo en lugar de eliminarlo.");
    for (const s of data.schedules.filter((x) => x.professional_id === p.id)) await remove("schedules", s.id);
    await remove("professionals", p.id);
    toast.success("Profesional eliminado");
  }

  return (
    <>
      <PageHeader title="Profesionales" description="Datos, servicios que realiza y horarios de atención.">
        <Button onClick={() => setEditing(emptyPro(data.specialties[0]?.id ?? ""))}><Plus />Nuevo profesional</Button>
      </PageHeader>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.professionals.map((p) => {
          const spec = data.specialties.find((s) => s.id === p.specialty_id);
          const days = [...new Set(data.schedules.filter((s) => s.professional_id === p.id).map((s) => s.weekday))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
          return (
            <div key={p.id} className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="grid size-11 shrink-0 place-items-center rounded-full font-semibold text-white" style={{ background: p.color }}>{p.first_name[0]}{p.last_name[0]}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{proName(p)} {!p.active && <Badge variant="secondary">Inactivo</Badge>}</div>
                  <div className="text-muted-foreground text-xs">{spec?.name}</div>
                  <div className="text-muted-foreground text-xs">{p.license}</div>
                </div>
                <Button size="icon-sm" variant="ghost" onClick={() => setEditing(p)} aria-label="Editar"><Pencil /></Button>
                <ConfirmDelete onConfirm={() => del(p)} />
              </div>
              <div className="flex flex-wrap gap-1">
                {p.service_ids.map((id) => {
                  const sv = data.services.find((s) => s.id === id);
                  return sv ? <Badge key={id} variant="outline"><span className="size-1.5 rounded-full" style={{ background: sv.color }} />{sv.name}</Badge> : null;
                })}
              </div>
              <div className="text-muted-foreground text-xs">Atiende: {days.length ? days.map((d) => WEEKDAYS_SHORT[d]).join(" · ") : "sin horarios"}</div>
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span>Activo (visible online)</span>
                <Switch checked={p.active} onCheckedChange={(v) => upsert("professionals", { ...p, active: v })} />
              </div>
            </div>
          );
        })}
      </div>
      <ProfessionalSheet key={editing?.id ?? "none"} pro={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function ProfessionalSheet({ pro, onClose }: { pro: Professional | null; onClose: () => void }) {
  const { data, upsert } = useStore();
  const [p, setP] = React.useState<Professional | null>(pro);
  if (!p) return null;
  const exists = data.professionals.some((x) => x.id === p.id);
  const set = <K extends keyof Professional>(k: K, v: Professional[K]) => setP({ ...p, [k]: v });

  async function save() {
    if (!p) return;
    if (!p.first_name.trim() || !p.last_name.trim()) return toast.error("Nombre y apellido son obligatorios.");
    await upsert("professionals", p);
    toast.success(exists ? "Profesional actualizado" : "Profesional creado. Ahora cargá sus horarios.");
  }

  return (
    <Sheet open={!!pro} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>{exists ? proName(p) : "Nuevo profesional"}</SheetTitle>
          <SheetDescription>Datos, servicios, horarios y bloqueos.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <Tabs defaultValue="datos">
            <TabsList>
              <TabsTrigger value="datos">Datos y servicios</TabsTrigger>
              <TabsTrigger value="horarios" disabled={!exists}>Horarios</TabsTrigger>
              <TabsTrigger value="bloqueos" disabled={!exists}>Bloqueos</TabsTrigger>
            </TabsList>
            <TabsContent value="datos" className="grid gap-4 pt-2">
              <div className="grid gap-4 sm:grid-cols-[100px_1fr_1fr]">
                <div className="grid gap-2"><Label>Título</Label><Input placeholder="Dra., Lic." value={p.title} onChange={(e) => set("title", e.target.value)} /></div>
                <div className="grid gap-2"><Label>Nombre *</Label><Input value={p.first_name} onChange={(e) => set("first_name", e.target.value)} /></div>
                <div className="grid gap-2"><Label>Apellido *</Label><Input value={p.last_name} onChange={(e) => set("last_name", e.target.value)} /></div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Especialidad</Label>
                  <Select value={p.specialty_id} onValueChange={(v) => set("specialty_id", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{data.specialties.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2"><Label>Matrícula / Título</Label><Input value={p.license} onChange={(e) => set("license", e.target.value)} /></div>
                <div className="grid gap-2"><Label>Teléfono</Label><Input value={p.phone} onChange={(e) => set("phone", e.target.value)} /></div>
                <div className="grid gap-2"><Label>Email (usuario de acceso)</Label><Input type="email" value={p.email} onChange={(e) => set("email", e.target.value)} /></div>
                <div className="grid gap-2"><Label>Color en agenda</Label><Input type="color" className="h-9 w-20 p-1" value={p.color} onChange={(e) => set("color", e.target.value)} /></div>
              </div>
              <div className="grid gap-2"><Label>Presentación</Label><Textarea value={p.bio} onChange={(e) => set("bio", e.target.value)} /></div>
              <div className="grid gap-2">
                <Label>Servicios que realiza</Label>
                <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                  {data.services.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={p.service_ids.includes(s.id)}
                        onCheckedChange={(v) => set("service_ids", v ? [...p.service_ids, s.id] : p.service_ids.filter((x) => x !== s.id))}
                      />
                      <span className="size-2 rounded-full" style={{ background: s.color }} />
                      {s.name} <span className="text-muted-foreground">({s.duration_min}′)</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end"><Button onClick={save}>Guardar</Button></div>
            </TabsContent>
            <TabsContent value="horarios" className="pt-2">
              <p className="text-muted-foreground mb-3 text-sm">Los cambios se guardan automáticamente y se reflejan al instante en la reserva online.</p>
              <ScheduleEditor professionalId={p.id} />
            </TabsContent>
            <TabsContent value="bloqueos" className="pt-2">
              <BlocksEditor professionalId={p.id} />
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}
