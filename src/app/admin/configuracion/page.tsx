"use client";
import * as React from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { CenterSettings } from "@/lib/types";
import { PageHeader } from "@/components/admin/admin-shell";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PRESETS = ["#0d9488", "#0ea5e9", "#6366f1", "#db2777", "#16a34a", "#b45309", "#334155"];

export default function SettingsPage() {
  const { data } = useStore();
  return <SettingsForm key={JSON.stringify(data.settings)} initial={data.settings} />;
}

function SettingsForm({ initial }: { initial: CenterSettings }) {
  const { updateSettings } = useStore();
  const [s, setS] = React.useState<CenterSettings>(initial);
  const set = <K extends keyof CenterSettings>(k: K, v: CenterSettings[K]) => setS({ ...s, [k]: v });

  async function save() {
    await updateSettings({ ...s, whatsapp: s.whatsapp.replace(/\D/g, "") });
    toast.success("Configuración guardada");
  }

  return (
    <>
      <PageHeader title="Configuración del centro" description="Identidad visible en el portal de turnos y en los mensajes de WhatsApp.">
        <Button onClick={save}><Save />Guardar</Button>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2"><Label>Nombre del centro</Label><Input value={s.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="grid gap-2"><Label>Bajada / Rubro</Label><Input value={s.tagline} onChange={(e) => set("tagline", e.target.value)} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>Dirección</Label><Input value={s.address} onChange={(e) => set("address", e.target.value)} /></div>
            <div className="grid gap-2"><Label>WhatsApp de recepción (con código de país)</Label><Input placeholder="5493511234567" value={s.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /></div>
            <div className="grid gap-2"><Label>Email</Label><Input value={s.email} onChange={(e) => set("email", e.target.value)} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>Horarios generales</Label><Input value={s.opening_hours} onChange={(e) => set("opening_hours", e.target.value)} /></div>
            <div className="grid gap-2 sm:col-span-2"><Label>URL del logo (opcional)</Label><Input placeholder="https://…/logo.png" value={s.logo_url ?? ""} onChange={(e) => set("logo_url", e.target.value || null)} /></div>
            <div className="grid gap-2"><Label>Intervalo entre turnos ofrecidos (min)</Label><Input type="number" min={5} step={5} value={s.slot_step_min} onChange={(e) => set("slot_step_min", Number(e.target.value))} /></div>
            <div className="grid gap-2"><Label>Ventana de reserva online (días)</Label><Input type="number" min={1} max={120} value={s.booking_window_days} onChange={(e) => set("booking_window_days", Number(e.target.value))} /></div>
            <div className="grid gap-2 sm:col-span-2">
              <Label>Color de acento</Label>
              <div className="flex flex-wrap items-center gap-2">
                {PRESETS.map((c) => (
                  <button key={c} type="button" onClick={() => set("accent_color", c)} className="size-8 cursor-pointer rounded-full border-2" style={{ background: c, borderColor: s.accent_color === c ? "#0f172a" : "transparent" }} aria-label={c} />
                ))}
                <Input type="color" className="h-8 w-14 p-1" value={s.accent_color} onChange={(e) => set("accent_color", e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vista previa</CardTitle>
            <CardDescription>Así se ve el encabezado del portal.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="rounded-lg border p-3" style={{ ["--primary" as string]: s.accent_color }}>
              <Brand />
            </div>
            <Button style={{ background: s.accent_color }}>Botón de ejemplo</Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
