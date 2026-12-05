// Modelo de datos del sistema. Los nombres de campos usan snake_case para mapear 1:1 con las tablas de Supabase.

export type AppointmentStatus = "pendiente" | "confirmado" | "en_sala" | "atendido" | "ausente" | "cancelado";
export type PaymentStatus = "pendiente" | "senado" | "abonado";
export type PaymentMethod = "efectivo" | "transferencia" | "obra_social" | "tarjeta";
export type AppointmentSource = "online" | "telefono" | "presencial";
export type Role = "admin" | "professional";

export interface CenterSettings {
  id: number;
  name: string;
  tagline: string;
  logo_url: string | null;
  accent_color: string;
  address: string;
  whatsapp: string; // formato internacional sin "+" ni espacios, ej 5493511234567
  email: string;
  opening_hours: string;
  slot_step_min: number; // paso entre inicios de turno (minutos)
  booking_window_days: number; // cuántos días hacia adelante se puede reservar online
}

export interface Specialty {
  id: string;
  name: string;
  description: string;
  icon: string; // nombre de ícono lucide (ver components/specialty-icon)
}

export interface Service {
  id: string;
  name: string;
  specialty_id: string;
  duration_min: number;
  price: number;
  color: string;
  description: string;
  active: boolean;
}

export interface Professional {
  id: string;
  title: string; // Dra., Lic., etc.
  first_name: string;
  last_name: string;
  specialty_id: string;
  license: string; // matrícula / título
  bio: string;
  phone: string;
  email: string;
  color: string;
  service_ids: string[];
  active: boolean;
}

export interface ScheduleRange {
  id: string;
  professional_id: string;
  weekday: number; // 0 = domingo ... 6 = sábado
  start_time: string; // "HH:MM"
  end_time: string;
}

export interface ScheduleBlock {
  id: string;
  professional_id: string;
  date_from: string; // YYYY-MM-DD
  date_to: string;
  start_time: string | null; // null => día completo
  end_time: string | null;
  reason: string;
}

export interface Insurance {
  id: string;
  name: string;
  active: boolean;
}

export interface Patient {
  id: string;
  first_name: string;
  last_name: string;
  dni: string;
  birth_date: string | null;
  phone: string;
  email: string | null;
  insurance_id: string | null; // null => Particular
  member_number: string | null;
  allergies: string | null;
  notes: string | null;
  created_at: string;
}

export interface Appointment {
  id: string;
  code: string;
  patient_id: string;
  professional_id: string;
  service_id: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string;
  status: AppointmentStatus;
  arrived_at: string | null; // HH:MM hora de llegada
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  amount: number;
  source: AppointmentSource;
  notes: string | null;
  created_at: string;
}

export interface ClinicalRecord {
  id: string;
  patient_id: string;
  professional_id: string;
  appointment_id: string | null;
  date: string;
  reason: string;
  evolution: string;
  indications: string;
  created_at: string;
}

export interface DemoUser {
  id: string;
  email: string;
  password: string;
  name: string;
  role: Role;
  professional_id: string | null;
}

export interface Session {
  user_id: string;
  email: string;
  name: string;
  role: Role;
  professional_id: string | null;
}

export interface DataState {
  settings: CenterSettings;
  specialties: Specialty[];
  services: Service[];
  professionals: Professional[];
  schedules: ScheduleRange[];
  blocks: ScheduleBlock[];
  insurances: Insurance[];
  patients: Patient[];
  appointments: Appointment[];
  clinical_records: ClinicalRecord[];
}

export type TableName = Exclude<keyof DataState, "settings">;
export type RowOf<T extends TableName> = DataState[T][number];
