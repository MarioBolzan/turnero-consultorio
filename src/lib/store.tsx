"use client";

import * as React from "react";
import type { Appointment, CenterSettings, DataState, Patient, RowOf, Session, TableName } from "./types";
import { buildSeed, DEMO_USERS } from "./seed";
import { addDays, todayISO, toMinutes, fromMinutes } from "./time";
import { busyFromData, computeSlots, type BusyInterval } from "./availability";
import { getSupabase, isSupabaseConfigured } from "./supabase/client";
import { FullLoading } from "@/components/loading";

const DEMO_KEY = "aura-demo-data-v1";
const DEMO_DATE_KEY = "aura-demo-seed-date";
const SESSION_KEY = "aura-demo-session";

export const MODE: "demo" | "supabase" = isSupabaseConfigured ? "supabase" : "demo";

const EMPTY: DataState = {
  ...buildSeed("2026-01-01"),
  specialties: [],
  services: [],
  professionals: [],
  schedules: [],
  blocks: [],
  insurances: [],
  patients: [],
  appointments: [],
  clinical_records: [],
};

export interface PublicBookingInput {
  professional_id: string;
  service_id: string;
  date: string;
  start_time: string;
  patient: Omit<Patient, "id" | "created_at">;
}

export interface PublicBookingResult {
  code: string;
  appointment_id: string;
  existing_patient: boolean;
}

interface StoreValue {
  mode: "demo" | "supabase";
  ready: boolean;
  data: DataState;
  session: Session | null;
  sessionReady: boolean;
  upsert: <T extends TableName>(table: T, row: RowOf<T>) => Promise<void>;
  remove: (table: TableName, id: string) => Promise<void>;
  updateSettings: (patch: Partial<CenterSettings>) => Promise<void>;
  getBusy: (professionalId: string, from: string, to: string, ignoreAppointmentId?: string) => Promise<BusyInterval[]>;
  getSlots: (professionalId: string, serviceId: string, date: string, busy: BusyInterval[]) => string[];
  checkDni: (dni: string) => Promise<{ exists: boolean; first_name?: string }>;
  bookPublic: (input: PublicBookingInput) => Promise<PublicBookingResult>;
  signIn: (email: string, password: string) => Promise<Session>;
  signOut: () => Promise<void>;
  resetDemo: () => void;
  reload: () => Promise<void>;
}

const StoreContext = React.createContext<StoreValue | null>(null);
const subscribeNoop = () => () => {};

export function newId(): string {
  return crypto.randomUUID();
}

export function newCode(centerName: string): string {
  // 3 primeras letras de la última palabra del nombre del centro (ej. "Centro Integral Aura" → AUR)
  const lastWord = centerName.trim().split(/\s+/).pop() ?? "";
  const prefix = lastWord.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "TRN";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${s}`;
}

function loadDemo(): DataState {
  const today = todayISO();
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    const seededOn = localStorage.getItem(DEMO_DATE_KEY);
    // El demo se re-siembra cada día para que siempre haya turnos "de hoy" y "de mañana".
    if (raw && seededOn === today) return JSON.parse(raw) as DataState;
  } catch {
    /* datos corruptos: re-sembrar */
  }
  const seed = buildSeed(today);
  localStorage.setItem(DEMO_KEY, JSON.stringify(seed));
  localStorage.setItem(DEMO_DATE_KEY, today);
  return seed;
}

const PUBLIC_TABLES: TableName[] = ["specialties", "services", "professionals", "schedules", "insurances"];
const PRIVATE_TABLES: TableName[] = ["blocks", "patients", "appointments", "clinical_records"];

async function loadSupabase(withPrivate: boolean): Promise<DataState> {
  const sb = getSupabase();
  const next: DataState = { ...EMPTY };
  const { data: settings } = await sb.from("settings").select("*").eq("id", 1).maybeSingle();
  if (settings) next.settings = settings as CenterSettings;
  const tables = withPrivate ? [...PUBLIC_TABLES, ...PRIVATE_TABLES] : PUBLIC_TABLES;
  const results = await Promise.all(tables.map((t) => sb.from(t).select("*")));
  results.forEach((r, i) => {
    if (r.error) console.warn(`[supabase] ${tables[i]}:`, r.error.message);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (next as any)[tables[i]] = (r.data ?? []).map((row: any) => normalizeRow(row));
  });
  return next;
}

// Postgres devuelve "HH:MM:SS" para columnas time; la app usa "HH:MM".
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeRow(row: any) {
  for (const k of ["start_time", "end_time", "arrived_at"]) {
    if (typeof row[k] === "string" && row[k].length >= 5) row[k] = row[k].slice(0, 5);
  }
  for (const k of ["price", "amount"]) if (row[k] != null) row[k] = Number(row[k]);
  return row;
}

async function supabaseSession(): Promise<Session | null> {
  const sb = getSupabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await sb.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile) return null;
  return { user_id: data.user.id, email: data.user.email ?? "", name: profile.full_name, role: profile.role, professional_id: profile.professional_id };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<DataState>(EMPTY);
  const [ready, setReady] = React.useState(false);
  const [session, setSession] = React.useState<Session | null>(null);
  const [sessionReady, setSessionReady] = React.useState(false);
  const mounted = React.useSyncExternalStore(subscribeNoop, () => true, () => false);

  const commitDemo = React.useCallback((updater: (d: DataState) => DataState) => {
    setData((prev) => {
      const next = updater(prev);
      localStorage.setItem(DEMO_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const reload = React.useCallback(async () => {
    if (MODE === "demo") {
      setData(loadDemo());
    } else {
      const s = await supabaseSession();
      setSession(s);
      setData(await loadSupabase(!!s));
    }
    setReady(true);
  }, []);

  // carga inicial + sesión
  React.useEffect(() => {
    (async () => {
      if (MODE === "demo") {
        setData(loadDemo());
        try {
          const raw = localStorage.getItem(SESSION_KEY);
          if (raw) setSession(JSON.parse(raw));
        } catch {
          /* noop */
        }
        setReady(true);
        setSessionReady(true);
      } else {
        const s = await supabaseSession().catch(() => null);
        setSession(s);
        setSessionReady(true);
        setData(await loadSupabase(!!s));
        setReady(true);
      }
    })();
  }, []);

  // "tiempo real": en demo se sincronizan pestañas vía evento storage; en Supabase vía Realtime.
  React.useEffect(() => {
    if (MODE === "demo") {
      const onStorage = (e: StorageEvent) => {
        if (e.key === DEMO_KEY && e.newValue) setData(JSON.parse(e.newValue));
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }
    if (!session) return;
    const sb = getSupabase();
    const channel = sb
      .channel("cambios-centro")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => reload())
      .on("postgres_changes", { event: "*", schema: "public", table: "patients" }, () => reload())
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [session, reload]);

  // color de acento configurable
  React.useEffect(() => {
    if (data.settings.accent_color) document.documentElement.style.setProperty("--primary", data.settings.accent_color);
  }, [data.settings.accent_color]);

  const upsert = React.useCallback(async <T extends TableName>(table: T, row: RowOf<T>) => {
    const apply = (d: DataState): DataState => {
      const list = d[table] as RowOf<T>[];
      const idx = list.findIndex((r) => r.id === row.id);
      const nextList = idx >= 0 ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row];
      return { ...d, [table]: nextList };
    };
    if (MODE === "demo") return commitDemo(apply);
    setData(apply);
    const { error } = await getSupabase().from(table).upsert(row);
    if (error) {
      await reload();
      throw new Error(error.message);
    }
  }, [commitDemo, reload]);

  const remove = React.useCallback(async (table: TableName, id: string) => {
    const apply = (d: DataState): DataState => ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) });
    if (MODE === "demo") return commitDemo(apply);
    setData(apply);
    const { error } = await getSupabase().from(table).delete().eq("id", id);
    if (error) {
      await reload();
      throw new Error(error.message);
    }
  }, [commitDemo, reload]);

  const updateSettings = React.useCallback(async (patch: Partial<CenterSettings>) => {
    if (MODE === "demo") return commitDemo((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    const { error } = await getSupabase().from("settings").update(patch).eq("id", 1);
    if (error) throw new Error(error.message);
  }, [commitDemo]);

  const getBusy = React.useCallback(async (professionalId: string, from: string, to: string, ignoreAppointmentId?: string) => {
    const d = data;
    if (MODE === "demo" || session) return busyFromData(d.appointments, d.blocks, professionalId, from, to, ignoreAppointmentId);
    // público en Supabase: RPC que solo expone intervalos ocupados (sin datos de pacientes)
    const { data: rows, error } = await getSupabase().rpc("get_busy_intervals", { p_professional_id: professionalId, p_from: from, p_to: to });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r: { date: string; start_time: string; end_time: string; kind: "appointment" | "block" }) => ({
      professional_id: professionalId,
      date: r.date,
      start: toMinutes(r.start_time.slice(0, 5)),
      end: toMinutes(r.end_time.slice(0, 5)),
      kind: r.kind,
    }));
  }, [session, data]);

  const getSlots = React.useCallback((professionalId: string, serviceId: string, date: string, busy: BusyInterval[]) => {
    const d = data;
    const service = d.services.find((s) => s.id === serviceId);
    if (!service) return [];
    return computeSlots({ schedules: d.schedules, busy, professionalId, date, durationMin: service.duration_min, stepMin: d.settings.slot_step_min || 15 });
  }, [data]);

  const checkDni = React.useCallback(async (dni: string) => {
    const clean = dni.replace(/\D/g, "");
    if (MODE === "demo") {
      const p = data.patients.find((x) => x.dni === clean);
      return p ? { exists: true, first_name: p.first_name } : { exists: false };
    }
    const { data: name } = await getSupabase().rpc("patient_first_name_by_dni", { p_dni: clean });
    return name ? { exists: true, first_name: name as string } : { exists: false };
  }, [data]);

  const bookPublic = React.useCallback(async (input: PublicBookingInput): Promise<PublicBookingResult> => {
    const d = data;
    const service = d.services.find((s) => s.id === input.service_id);
    if (!service) throw new Error("Servicio inexistente");
    const end_time = fromMinutes(toMinutes(input.start_time) + service.duration_min);
    const dni = input.patient.dni.replace(/\D/g, "");

    if (MODE === "supabase") {
      const { data: res, error } = await getSupabase().rpc("book_appointment", {
        p_professional_id: input.professional_id,
        p_service_id: input.service_id,
        p_date: input.date,
        p_start_time: input.start_time,
        p_patient: { ...input.patient, dni },
      });
      if (error) throw new Error(error.message.includes("ocupado") ? "Ese horario acaba de ser reservado. Elegí otro." : error.message);
      return res as PublicBookingResult;
    }

    // modo demo: revalidar disponibilidad justo antes de grabar (evita doble reserva)
    const busy = busyFromData(d.appointments, d.blocks, input.professional_id, input.date, input.date);
    const slots = computeSlots({ schedules: d.schedules, busy, professionalId: input.professional_id, date: input.date, durationMin: service.duration_min, stepMin: d.settings.slot_step_min || 15, leadMin: 0 });
    if (!slots.includes(input.start_time)) throw new Error("Ese horario acaba de ser reservado. Elegí otro.");

    let patient = d.patients.find((p) => p.dni === dni);
    const existing = !!patient;
    if (patient) {
      patient = { ...patient, phone: input.patient.phone || patient.phone, email: input.patient.email || patient.email };
    } else {
      patient = { ...input.patient, dni, id: newId(), created_at: new Date().toISOString() };
    }
    const appointment: Appointment = {
      id: newId(),
      code: newCode(d.settings.name),
      patient_id: patient.id,
      professional_id: input.professional_id,
      service_id: input.service_id,
      date: input.date,
      start_time: input.start_time,
      end_time,
      status: "pendiente",
      arrived_at: null,
      payment_status: "pendiente",
      payment_method: null,
      amount: 0,
      source: "online",
      notes: null,
      created_at: new Date().toISOString(),
    };
    const p = patient;
    commitDemo((s) => ({
      ...s,
      patients: existing ? s.patients.map((x) => (x.id === p.id ? p : x)) : [...s.patients, p],
      appointments: [...s.appointments, appointment],
    }));
    return { code: appointment.code, appointment_id: appointment.id, existing_patient: existing };
  }, [commitDemo, data]);

  const signIn = React.useCallback(async (email: string, password: string) => {
    if (MODE === "demo") {
      const u = DEMO_USERS.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error("Email o contraseña incorrectos.");
      const s: Session = { user_id: u.id, email: u.email, name: u.name, role: u.role, professional_id: u.professional_id };
      localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      setSession(s);
      return s;
    }
    const sb = getSupabase();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error("Email o contraseña incorrectos.");
    const s = await supabaseSession();
    if (!s) throw new Error("Tu usuario no tiene un perfil asignado (tabla profiles).");
    setSession(s);
    setData(await loadSupabase(true));
    return s;
  }, []);

  const signOut = React.useCallback(async () => {
    if (MODE === "demo") localStorage.removeItem(SESSION_KEY);
    else await getSupabase().auth.signOut();
    setSession(null);
  }, []);

  const resetDemo = React.useCallback(() => {
    if (MODE !== "demo") return;
    localStorage.removeItem(DEMO_KEY);
    setData(loadDemo());
  }, []);

  const value: StoreValue = {
    mode: MODE,
    ready,
    data,
    session,
    sessionReady,
    upsert,
    remove,
    updateSettings,
    getBusy,
    getSlots,
    checkDni,
    bookPublic,
    signIn,
    signOut,
    resetDemo,
    reload,
  };
  // Toda la app depende de datos del navegador (localStorage / sesión de Supabase) y de la fecha actual,
  // así que se renderiza recién después de montar en el cliente.
  return <StoreContext.Provider value={value}>{mounted ? children : <FullLoading />}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = React.useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de <StoreProvider>");
  return ctx;
}

/** Helpers de lectura con índices */
export function useLookups() {
  const { data } = useStore();
  return React.useMemo(() => {
    const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
    return {
      patients: byId(data.patients),
      professionals: byId(data.professionals),
      services: byId(data.services),
      specialties: byId(data.specialties),
      insurances: byId(data.insurances),
    };
  }, [data]);
}

export { addDays };
