import type { AppointmentStatus, PaymentMethod, PaymentStatus, Patient, Professional } from "./types";

export const money = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(n || 0);

export const proName = (p?: Professional | null) => (p ? `${p.title ? p.title + " " : ""}${p.first_name} ${p.last_name}` : "—");
export const patientName = (p?: Patient | null) => (p ? `${p.first_name} ${p.last_name}` : "—");
export const initials = (first: string, last: string) => `${first?.[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();

export const STATUS: Record<AppointmentStatus, { label: string; className: string; dot: string }> = {
  pendiente: { label: "Pendiente", className: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-400" },
  confirmado: { label: "Confirmado", className: "bg-sky-50 text-sky-800 border-sky-200", dot: "bg-sky-500" },
  en_sala: { label: "En sala de espera", className: "bg-violet-50 text-violet-800 border-violet-200", dot: "bg-violet-500" },
  atendido: { label: "Atendido", className: "bg-emerald-50 text-emerald-800 border-emerald-200", dot: "bg-emerald-500" },
  ausente: { label: "Ausente", className: "bg-orange-50 text-orange-800 border-orange-200", dot: "bg-orange-500" },
  cancelado: { label: "Cancelado", className: "bg-red-50 text-red-700 border-red-200", dot: "bg-red-500" },
};

export const STATUS_ORDER: AppointmentStatus[] = ["pendiente", "confirmado", "en_sala", "atendido", "ausente", "cancelado"];

export const PAYMENT: Record<PaymentStatus, { label: string; className: string }> = {
  pendiente: { label: "Pago pendiente", className: "bg-slate-50 text-slate-600 border-slate-200" },
  senado: { label: "Señado", className: "bg-blue-50 text-blue-700 border-blue-200" },
  abonado: { label: "Abonado", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  obra_social: "Obra social",
  tarjeta: "Tarjeta",
};

export function waLink(phone: string, text: string) {
  const clean = (phone || "").replace(/\D/g, "");
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}
