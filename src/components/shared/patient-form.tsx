"use client";
import * as React from "react";
import { toast } from "sonner";
import { newId, useStore } from "@/lib/store";
import type { Patient } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function emptyPatient(): Patient {
  return { id: newId(), first_name: "", last_name: "", dni: "", birth_date: null, phone: "", email: null, insurance_id: null, member_number: null, allergies: null, notes: null, created_at: new Date().toISOString() };
}

export function PatientFormDialog({
  open,
  onOpenChange,
  patient,
  onSaved,
  quick,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  patient: Patient | null;
  onSaved?: (p: Patient) => void;
  quick?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <PatientFormBody patient={patient} onOpenChange={onOpenChange} onSaved={onSaved} quick={quick} />
      </DialogContent>
    </Dialog>
  );
}

function PatientFormBody({ patient, onOpenChange, onSaved, quick }: { patient: Patient | null; onOpenChange: (v: boolean) => void; onSaved?: (p: Patient) => void; quick?: boolean }) {
  const { data, upsert } = useStore();
  const [p, setP] = React.useState<Patient>(() => patient ?? emptyPatient());
  const isNew = !data.patients.some((x) => x.id === p.id);

  async function save() {
    const dni = p.dni.replace(/\D/g, "");
    if (!p.first_name.trim() || !p.last_name.trim() || dni.length < 6) return toast.error("Nombre, apellido y DNI son obligatorios.");
    const dup = data.patients.find((x) => x.dni === dni && x.id !== p.id);
    if (dup) return toast.error(`Ya existe un paciente con DNI ${dni}: ${dup.first_name} ${dup.last_name}.`);
    const row: Patient = { ...p, dni, first_name: p.first_name.trim(), last_name: p.last_name.trim(), phone: p.phone.replace(/\D/g, "") };
    try {
      await upsert("patients", row);
      toast.success(isNew ? "Paciente creado" : "Ficha actualizada");
      onSaved?.(row);
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const set = <K extends keyof Patient>(k: K, v: Patient[K]) => setP((x) => ({ ...x, [k]: v }));

  return (
      <>
        <DialogHeader>
          <DialogTitle>{isNew ? (quick ? "Alta rápida de paciente" : "Nuevo paciente") : "Editar ficha del paciente"}</DialogTitle>
          <DialogDescription>El DNI identifica al paciente y evita duplicados.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Nombre *"><Input value={p.first_name} onChange={(e) => set("first_name", e.target.value)} /></F>
          <F label="Apellido *"><Input value={p.last_name} onChange={(e) => set("last_name", e.target.value)} /></F>
          <F label="DNI / Documento *"><Input inputMode="numeric" value={p.dni} onChange={(e) => set("dni", e.target.value)} /></F>
          <F label="Teléfono / WhatsApp"><Input inputMode="tel" value={p.phone} onChange={(e) => set("phone", e.target.value)} /></F>
          {!quick && (
            <>
              <F label="Fecha de nacimiento"><Input type="date" value={p.birth_date ?? ""} onChange={(e) => set("birth_date", e.target.value || null)} /></F>
              <F label="Email"><Input type="email" value={p.email ?? ""} onChange={(e) => set("email", e.target.value || null)} /></F>
            </>
          )}
          <F label="Cobertura médica">
            <Select value={p.insurance_id ?? "particular"} onValueChange={(v) => set("insurance_id", v === "particular" ? null : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="particular">Particular</SelectItem>
                {data.insurances.map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </F>
          <F label="N° de afiliado"><Input value={p.member_number ?? ""} disabled={!p.insurance_id} onChange={(e) => set("member_number", e.target.value || null)} /></F>
          {!quick && (
            <>
              <div className="sm:col-span-2"><F label="Alergias / Contraindicaciones"><Textarea value={p.allergies ?? ""} onChange={(e) => set("allergies", e.target.value || null)} /></F></div>
              <div className="sm:col-span-2"><F label="Observaciones generales"><Textarea value={p.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} /></F></div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={save}>Guardar</Button>
        </DialogFooter>
      </>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
