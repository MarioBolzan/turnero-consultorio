"use client";
import * as React from "react";
import { FileText, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { Patient } from "@/lib/types";
import { ageFrom, formatDateShort } from "@/lib/time";
import { patientName } from "@/lib/format";
import { PageHeader } from "@/components/admin/admin-shell";
import { PatientFormDialog } from "@/components/shared/patient-form";
import { PatientRecordSheet } from "@/components/shared/patient-record-sheet";
import { ConfirmDelete } from "@/components/shared/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function PatientsPage() {
  const { data, remove } = useStore();
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Patient | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [recordOf, setRecordOf] = React.useState<string | null>(null);

  const t = q.trim().toLowerCase();
  const list = data.patients
    .filter((p) => !t || p.dni.includes(t) || `${p.first_name} ${p.last_name}`.toLowerCase().includes(t) || `${p.last_name} ${p.first_name}`.toLowerCase().includes(t))
    .sort((a, b) => a.last_name.localeCompare(b.last_name));

  function lastVisit(id: string) {
    const past = data.appointments.filter((a) => a.patient_id === id && a.status === "atendido").sort((a, b) => b.date.localeCompare(a.date));
    return past[0]?.date;
  }

  async function del(p: Patient) {
    if (data.appointments.some((a) => a.patient_id === p.id) || data.clinical_records.some((r) => r.patient_id === p.id)) {
      return toast.error("El paciente tiene turnos o historia clínica: no se puede eliminar.");
    }
    await remove("patients", p.id);
    toast.success("Paciente eliminado");
  }

  return (
    <>
      <PageHeader title="Pacientes" description={`${data.patients.length} fichas registradas.`}>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus />Nuevo paciente</Button>
      </PageHeader>
      <div className="relative mb-4 max-w-md">
        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
        <Input className="bg-white pl-9" placeholder="Buscar por DNI o nombre…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="rounded-xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Paciente</TableHead>
              <TableHead>DNI</TableHead>
              <TableHead className="hidden md:table-cell">Edad</TableHead>
              <TableHead className="hidden md:table-cell">Cobertura</TableHead>
              <TableHead className="hidden lg:table-cell">Teléfono</TableHead>
              <TableHead className="hidden lg:table-cell">Última atención</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((p) => {
              const ins = data.insurances.find((i) => i.id === p.insurance_id);
              const lv = lastVisit(p.id);
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <button className="cursor-pointer font-medium hover:underline" onClick={() => setRecordOf(p.id)}>{patientName(p)}</button>
                    {p.allergies && <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700">Alergias</span>}
                  </TableCell>
                  <TableCell className="tabular-nums">{p.dni}</TableCell>
                  <TableCell className="hidden md:table-cell">{ageFrom(p.birth_date) ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell">{ins?.name ?? "Particular"}</TableCell>
                  <TableCell className="hidden lg:table-cell">{p.phone}</TableCell>
                  <TableCell className="hidden lg:table-cell">{lv ? formatDateShort(lv) : "—"}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="outline" onClick={() => setRecordOf(p.id)}><FileText />Ficha</Button>
                      <Button size="icon-sm" variant="ghost" onClick={() => { setEditing(p); setFormOpen(true); }} aria-label="Editar"><Pencil /></Button>
                      <ConfirmDelete onConfirm={() => del(p)} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {list.length === 0 && (
              <TableRow><TableCell colSpan={7} className="text-muted-foreground py-10 text-center">Sin resultados.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <PatientFormDialog open={formOpen} onOpenChange={setFormOpen} patient={editing} />
      <PatientRecordSheet patientId={recordOf} open={!!recordOf} onOpenChange={(v) => !v && setRecordOf(null)} canEditPatient />
    </>
  );
}
