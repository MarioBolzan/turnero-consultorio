"use client";
import { ArrowRight, Banknote, CheckCheck, DoorOpen, FileText, MessageCircle, MoreHorizontal, Pencil, UserX, XCircle } from "lucide-react";
import type { Appointment } from "@/lib/types";
import { useStore } from "@/lib/store";
import { money, patientName, proName } from "@/lib/format";
import { StatusBadge, PaymentBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAppointmentActions } from "./appointment-actions";
import { cn } from "@/lib/utils";

/** Fila de turno con acciones rápidas de 1 clic para recepción. */
export function AppointmentRow({ a, onEdit, onOpenRecord, showPro = true }: { a: Appointment; onEdit: () => void; onOpenRecord: () => void; showPro?: boolean }) {
  const { data } = useStore();
  const { setStatus, markPaid, reminderLink } = useAppointmentActions();
  const p = data.patients.find((x) => x.id === a.patient_id);
  const pro = data.professionals.find((x) => x.id === a.professional_id);
  const sv = data.services.find((x) => x.id === a.service_id);
  const ins = data.insurances.find((x) => x.id === p?.insurance_id);
  const dim = a.status === "cancelado" || a.status === "ausente";

  const next =
    a.status === "pendiente" ? { label: "Confirmar", icon: CheckCheck, to: "confirmado" as const } :
    a.status === "confirmado" ? { label: "Llegó", icon: DoorOpen, to: "en_sala" as const } :
    a.status === "en_sala" ? { label: "Atendido", icon: ArrowRight, to: "atendido" as const } : null;

  return (
    <div
      data-testid="appointment-row"
      className={cn("group relative flex flex-col gap-3 rounded-xl border bg-white p-3 shadow-xs transition sm:flex-row sm:items-center", a.status === "en_sala" && "ring-2 ring-violet-200 border-violet-300", dim && "opacity-60")}
    >
      <span className="absolute inset-y-3 left-0 w-1 rounded-r" style={{ background: sv?.color ?? pro?.color }} />
      <div className="flex w-20 shrink-0 flex-row items-baseline gap-2 pl-2 sm:flex-col sm:gap-0">
        <div className="text-lg font-semibold tabular-nums">{a.start_time}</div>
        <div className="text-muted-foreground text-xs tabular-nums">a {a.end_time}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onOpenRecord} className="cursor-pointer truncate font-medium hover:underline">{patientName(p)}</button>
          <StatusBadge status={a.status} />
          {a.status === "en_sala" && a.arrived_at && <span className="text-xs text-violet-700">llegó {a.arrived_at}</span>}
        </div>
        <div className="text-muted-foreground truncate text-sm">
          {sv?.name}{showPro && <> · {proName(pro)}</>} · {ins?.name ?? "Particular"}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <PaymentBadge status={a.payment_status} />
        {a.payment_status !== "pendiente" && a.amount > 0 && <span className="text-muted-foreground text-xs">{money(a.amount)}</span>}
        {next && (
          <Button size="sm" variant={a.status === "en_sala" ? "default" : "outline"} onClick={() => setStatus(a, next.to)} data-testid={`action-${next.to}`}>
            <next.icon />{next.label}
          </Button>
        )}
        {a.payment_status !== "abonado" && a.status !== "cancelado" && (
          <Button size="sm" variant="outline" onClick={() => markPaid(a)}><Banknote />Cobrar</Button>
        )}
        <Button size="icon-sm" variant="ghost" asChild aria-label="Enviar recordatorio por WhatsApp">
          <a href={reminderLink(a)} target="_blank" rel="noreferrer"><MessageCircle className="text-[#25D366]" /></a>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Más acciones"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}><Pencil />Editar / reprogramar</DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenRecord}><FileText />Ficha del paciente</DropdownMenuItem>
            <DropdownMenuSeparator />
            {a.status !== "ausente" && <DropdownMenuItem onClick={() => setStatus(a, "ausente")}><UserX />Marcar ausente</DropdownMenuItem>}
            {a.status !== "cancelado" && <DropdownMenuItem variant="destructive" onClick={() => setStatus(a, "cancelado")}><XCircle />Cancelar turno</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
