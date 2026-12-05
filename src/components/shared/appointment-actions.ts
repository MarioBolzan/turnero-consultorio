"use client";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { Appointment, AppointmentStatus, PaymentMethod } from "@/lib/types";
import { nowHHMM, formatDateLong } from "@/lib/time";
import { STATUS, proName, waLink } from "@/lib/format";

export function useAppointmentActions() {
  const { upsert, data } = useStore();

  async function setStatus(a: Appointment, status: AppointmentStatus) {
    const next: Appointment = { ...a, status, arrived_at: status === "en_sala" ? a.arrived_at ?? nowHHMM() : a.arrived_at };
    try {
      await upsert("appointments", next);
      toast.success(`Turno ${STATUS[status].label.toLowerCase()}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function markPaid(a: Appointment, method: PaymentMethod = "efectivo") {
    const service = data.services.find((s) => s.id === a.service_id);
    const amount = a.amount && a.payment_status === "abonado" ? a.amount : service?.price ?? a.amount;
    try {
      await upsert("appointments", { ...a, payment_status: "abonado", payment_method: a.payment_method ?? method, amount });
      toast.success("Pago registrado");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  function reminderLink(a: Appointment) {
    const p = data.patients.find((x) => x.id === a.patient_id);
    const pro = data.professionals.find((x) => x.id === a.professional_id);
    const sv = data.services.find((x) => x.id === a.service_id);
    const s = data.settings;
    const text = `Hola ${p?.first_name ?? ""}! Te recordamos tu turno en ${s.name}: ${sv?.name ?? ""} con ${proName(pro)} el ${formatDateLong(a.date)} a las ${a.start_time} hs (${s.address}). Respondé SI para confirmar o avisanos si necesitás reprogramar. Código: ${a.code}`;
    return waLink(p?.phone ?? "", text);
  }

  return { setStatus, markPaid, reminderLink };
}
