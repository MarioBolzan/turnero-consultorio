import type { Appointment, ClinicalRecord, DataState, DemoUser, Patient, ScheduleRange } from "./types";
import { addDays, weekdayOf } from "./time";

// IDs determinísticos (UUID válidos) para que el seed local y el seed SQL coincidan.
const uid = (prefix: number, n: number) => `00000000-0000-4000-8${String(prefix).padStart(3, "0")}-${String(n).padStart(12, "0")}`;

export const IDS = {
  spec: { estetica: uid(1, 1), psico: uid(1, 2), depi: uid(1, 3), kine: uid(1, 4) },
  srv: { consultaDerm: uid(2, 1), toxina: uid(2, 2), psicoterapia: uid(2, 3), depiZona: uid(2, 4), depiPiernas: uid(2, 5), drenaje: uid(2, 6) },
  pro: { lucia: uid(3, 1), martin: uid(3, 2), camila: uid(3, 3) },
  ins: { osde: uid(4, 1), swiss: uid(4, 2), galeno: uid(4, 3), pami: uid(4, 4), ioma: uid(4, 5) },
  pat: { valentina: uid(5, 1), juan: uid(5, 2), carolina: uid(5, 3), diego: uid(5, 4), florencia: uid(5, 5) },
};

export const DEMO_PASSWORD = "demo1234";

export const DEMO_USERS: DemoUser[] = [
  { id: uid(9, 1), email: "recepcion@aura.demo", password: DEMO_PASSWORD, name: "Sofía Paz (Recepción)", role: "admin", professional_id: null },
  { id: uid(9, 2), email: "lucia@aura.demo", password: DEMO_PASSWORD, name: "Dra. Lucía Fernández", role: "professional", professional_id: IDS.pro.lucia },
  { id: uid(9, 3), email: "martin@aura.demo", password: DEMO_PASSWORD, name: "Lic. Martín Acosta", role: "professional", professional_id: IDS.pro.martin },
  { id: uid(9, 4), email: "camila@aura.demo", password: DEMO_PASSWORD, name: "Camila Ríos", role: "professional", professional_id: IDS.pro.camila },
];

function schedulesSeed(): ScheduleRange[] {
  const out: ScheduleRange[] = [];
  let n = 1;
  const add = (pro: string, days: number[], start: string, end: string) => {
    for (const d of days) out.push({ id: uid(6, n++), professional_id: pro, weekday: d, start_time: start, end_time: end });
  };
  // Dra. Lucía Fernández: mañanas L a V + tardes Mar/Jue + sábado
  add(IDS.pro.lucia, [1, 2, 3, 4, 5], "09:00", "13:00");
  add(IDS.pro.lucia, [2, 4], "15:00", "19:00");
  add(IDS.pro.lucia, [6], "09:00", "12:00");
  // Lic. Martín Acosta: tardes L a V, martes también mañana, sábado mañana
  add(IDS.pro.martin, [1, 2, 3, 4, 5], "14:00", "20:00");
  add(IDS.pro.martin, [2], "09:00", "13:00");
  add(IDS.pro.martin, [6], "09:00", "13:00");
  // Camila Ríos: doble turno L a V, sábado mañana
  add(IDS.pro.camila, [1, 2, 3, 4, 5], "10:00", "14:00");
  add(IDS.pro.camila, [1, 2, 3, 4, 5], "16:00", "20:00");
  add(IDS.pro.camila, [6], "10:00", "14:00");
  return out;
}

/** Construye el set de datos demo relativo a la fecha `today` (YYYY-MM-DD). */
export function buildSeed(today: string): DataState {
  const created = `${addDays(today, -60)}T10:00:00.000Z`;
  // Si hoy es domingo, el demo usa el lunes como "hoy laboral" para que el tablero se vea vivo igual.
  const d0 = today;
  const d1 = addDays(today, weekdayOf(today) === 6 ? 2 : 1);

  const patients: Patient[] = [
    { id: IDS.pat.valentina, first_name: "Valentina", last_name: "Gómez", dni: "35123456", birth_date: "1990-04-12", phone: "5493511111111", email: "valen.gomez@mail.com", insurance_id: IDS.ins.osde, member_number: "61-123456-01", allergies: "Alergia a la penicilina", notes: "Piel sensible, fototipo II.", created_at: created },
    { id: IDS.pat.juan, first_name: "Juan Pablo", last_name: "Martínez", dni: "28987654", birth_date: "1982-09-30", phone: "5493512222222", email: "jpmartinez@mail.com", insurance_id: IDS.ins.swiss, member_number: "SM-8890221", allergies: null, notes: "Prefiere turnos después de las 18 hs.", created_at: created },
    { id: IDS.pat.carolina, first_name: "Carolina", last_name: "López", dni: "40555123", birth_date: "1997-01-22", phone: "5493513333333", email: "caro.lopez@mail.com", insurance_id: null, member_number: null, allergies: "Látex", notes: "Fototipo III. Tratamiento de depilación en curso (sesión 4 de 8).", created_at: created },
    { id: IDS.pat.diego, first_name: "Diego", last_name: "Sánchez", dni: "31444777", birth_date: "1985-06-15", phone: "5493514444444", email: null, insurance_id: IDS.ins.galeno, member_number: "GA-55120-3", allergies: null, notes: null, created_at: created },
    { id: IDS.pat.florencia, first_name: "Florencia", last_name: "Ruiz", dni: "38222999", birth_date: "1994-11-03", phone: "5493515555555", email: "flor.ruiz@mail.com", insurance_id: IDS.ins.osde, member_number: "61-998877-02", allergies: "AINEs (ibuprofeno)", notes: "Embarazo descartado. Consultar antes de tratamientos con láser.", created_at: created },
  ];

  let an = 1;
  const appt = (
    patient: string,
    pro: string,
    service: string,
    date: string,
    start: string,
    end: string,
    status: Appointment["status"],
    extra: Partial<Appointment> = {}
  ): Appointment => ({
    id: uid(7, an),
    code: `AUR-${String(1000 + an++)}`,
    patient_id: patient,
    professional_id: pro,
    service_id: service,
    date,
    start_time: start,
    end_time: end,
    status,
    arrived_at: null,
    payment_status: "pendiente",
    payment_method: null,
    amount: 0,
    source: "online",
    notes: null,
    created_at: created,
    ...extra,
  });

  const P = IDS.pro;
  const S = IDS.srv;
  const X = IDS.pat;
  const appointments: Appointment[] = [
    // Hoy — Dra. Lucía Fernández (30 min)
    appt(X.valentina, P.lucia, S.consultaDerm, d0, "09:00", "09:30", "atendido", { arrived_at: "08:52", payment_status: "abonado", payment_method: "obra_social", amount: 25000 }),
    appt(X.florencia, P.lucia, S.toxina, d0, "09:30", "10:00", "atendido", { arrived_at: "09:25", payment_status: "abonado", payment_method: "tarjeta", amount: 180000, source: "telefono" }),
    appt(X.diego, P.lucia, S.consultaDerm, d0, "10:30", "11:00", "en_sala", { arrived_at: "10:21", payment_status: "senado", payment_method: "transferencia", amount: 10000 }),
    appt(X.juan, P.lucia, S.consultaDerm, d0, "11:00", "11:30", "confirmado"),
    appt(X.carolina, P.lucia, S.consultaDerm, d0, "12:00", "12:30", "pendiente"),
    // Hoy — Lic. Martín Acosta (45 min)
    appt(X.juan, P.martin, S.psicoterapia, d0, "09:00", "09:45", "atendido", { arrived_at: "08:58", payment_status: "abonado", payment_method: "efectivo", amount: 30000 }),
    appt(X.florencia, P.martin, S.psicoterapia, d0, "10:00", "10:45", "en_sala", { arrived_at: "09:50", source: "presencial" }),
    appt(X.diego, P.martin, S.psicoterapia, d0, "11:00", "11:45", "confirmado"),
    appt(X.valentina, P.martin, S.psicoterapia, d0, "12:00", "12:45", "ausente"),
    // Hoy — Camila Ríos (20/40/60 min)
    appt(X.carolina, P.camila, S.depiPiernas, d0, "10:00", "10:40", "atendido", { arrived_at: "09:55", payment_status: "abonado", payment_method: "transferencia", amount: 35000 }),
    appt(X.valentina, P.camila, S.depiZona, d0, "10:40", "11:00", "confirmado"),
    appt(X.florencia, P.camila, S.drenaje, d0, "11:00", "12:00", "pendiente", { source: "telefono" }),
    appt(X.juan, P.camila, S.depiZona, d0, "12:20", "12:40", "cancelado", { notes: "Canceló por WhatsApp." }),
    // Próximo día hábil
    appt(X.juan, P.lucia, S.consultaDerm, d1, "09:00", "09:30", "confirmado"),
    appt(X.carolina, P.lucia, S.toxina, d1, "10:00", "10:30", "pendiente"),
    appt(X.valentina, P.martin, S.psicoterapia, d1, "14:00", "14:45", "confirmado"),
    appt(X.diego, P.martin, S.psicoterapia, d1, "15:00", "15:45", "pendiente"),
    appt(X.carolina, P.camila, S.depiPiernas, d1, "10:00", "10:40", "confirmado", { payment_status: "senado", payment_method: "transferencia", amount: 15000 }),
    appt(X.florencia, P.camila, S.depiZona, d1, "16:00", "16:20", "pendiente"),
  ];

  let rn = 1;
  const rec = (patient: string, pro: string, daysAgo: number, reason: string, evolution: string, indications: string): ClinicalRecord => ({
    id: uid(8, rn++),
    patient_id: patient,
    professional_id: pro,
    appointment_id: null,
    date: addDays(today, -daysAgo),
    reason,
    evolution,
    indications,
    created_at: `${addDays(today, -daysAgo)}T12:00:00.000Z`,
  });

  const clinical_records: ClinicalRecord[] = [
    rec(X.valentina, P.lucia, 45, "Control de lunares", "Dermatoscopía de 12 lesiones pigmentadas. Sin criterios de malignidad. Nevo en dorso con leve asimetría: se registra fotografía de control.", "Protector solar FPS 50 diario. Control en 6 meses."),
    rec(X.valentina, P.martin, 20, "Sesión 3 — ansiedad laboral", "Refiere mejor manejo de situaciones de estrés. Se trabajó técnica de respiración diafragmática y registro de pensamientos automáticos.", "Continuar con registro diario. Próxima sesión: abordar hábitos de sueño."),
    rec(X.juan, P.martin, 14, "Sesión 5 — duelo", "Evolución favorable. Retomó actividades sociales. Se exploran recursos de afrontamiento.", "Sesiones quincenales a partir del próximo mes."),
    rec(X.carolina, P.camila, 60, "Depilación láser — sesión 2", "Zona: piernas completas. Láser diodo 808 nm. Fluencia 18 J/cm², pulso 30 ms. Fototipo III. Tolerancia buena, eritema leve perifolicular.", "Evitar sol 48 hs. Aplicar aloe vera. Próxima sesión en 6 semanas."),
    rec(X.carolina, P.camila, 30, "Depilación láser — sesión 3", "Zona: piernas completas. Fluencia 20 J/cm², pulso 30 ms. Reducción visible del vello (~40%).", "Mismos cuidados. Sesión 4 en 6 semanas."),
    rec(X.diego, P.lucia, 90, "Consulta por acné adulto", "Lesiones papulopustulosas en zona mandibular. Se indica tratamiento tópico.", "Adapaleno 0,1% gel nocturno. Limpiador suave. Control en 8 semanas."),
    rec(X.florencia, P.lucia, 35, "Evaluación para toxina botulínica", "Arrugas dinámicas en entrecejo y frente. Sin contraindicaciones. Alergia a AINEs registrada.", "Se agenda aplicación. No usar ibuprofeno; en caso de dolor, paracetamol."),
    rec(X.florencia, P.martin, 10, "Primera entrevista", "Motivo de consulta: dificultades para conciliar el sueño y preocupación persistente. Se acuerda encuadre semanal.", "Diario de sueño durante 2 semanas."),
  ];

  return {
    settings: {
      id: 1,
      name: "Centro Integral Aura",
      tagline: "Salud & Estética",
      logo_url: null,
      accent_color: "#0d9488",
      address: "Av. Rafael Núñez 4520, Cerro de las Rosas, Córdoba",
      whatsapp: "5493510000000",
      email: "turnos@centroaura.com.ar",
      opening_hours: "Lunes a viernes de 9 a 20 hs · Sábados de 9 a 14 hs",
      slot_step_min: 15,
      booking_window_days: 21,
    },
    specialties: [
      { id: IDS.spec.estetica, name: "Dermatología & Medicina Estética", description: "Consultas dermatológicas y tratamientos faciales.", icon: "sparkles" },
      { id: IDS.spec.psico, name: "Psicología", description: "Terapia individual para adolescentes y adultos.", icon: "brain" },
      { id: IDS.spec.depi, name: "Depilación Láser & Estética Corporal", description: "Láser diodo, drenaje linfático y modelado corporal.", icon: "zap" },
      { id: IDS.spec.kine, name: "Kinesiología", description: "Rehabilitación y fisioterapia (próximamente).", icon: "activity" },
    ],
    services: [
      { id: S.consultaDerm, name: "Consulta dermatológica", specialty_id: IDS.spec.estetica, duration_min: 30, price: 25000, color: "#0ea5e9", description: "Evaluación de piel, lunares y control dermatoscópico.", active: true },
      { id: S.toxina, name: "Aplicación de toxina botulínica", specialty_id: IDS.spec.estetica, duration_min: 30, price: 180000, color: "#8b5cf6", description: "Tratamiento de arrugas de expresión (incluye control a los 15 días).", active: true },
      { id: S.psicoterapia, name: "Sesión de psicoterapia", specialty_id: IDS.spec.psico, duration_min: 45, price: 30000, color: "#f59e0b", description: "Sesión individual presencial.", active: true },
      { id: S.depiZona, name: "Depilación láser — zona pequeña", specialty_id: IDS.spec.depi, duration_min: 20, price: 15000, color: "#ec4899", description: "Axilas, bozo, mentón o cavado.", active: true },
      { id: S.depiPiernas, name: "Depilación láser — piernas completas", specialty_id: IDS.spec.depi, duration_min: 40, price: 35000, color: "#f43f5e", description: "Láser diodo de última generación.", active: true },
      { id: S.drenaje, name: "Drenaje linfático manual", specialty_id: IDS.spec.depi, duration_min: 60, price: 28000, color: "#10b981", description: "Técnica Vodder, cuerpo completo.", active: true },
    ],
    professionals: [
      { id: P.lucia, title: "Dra.", first_name: "Lucía", last_name: "Fernández", specialty_id: IDS.spec.estetica, license: "M.P. 34.512 — Especialista en Dermatología", bio: "Médica dermatóloga (UNC) con 12 años de experiencia en medicina estética.", phone: "5493516000001", email: "lucia@aura.demo", color: "#0ea5e9", service_ids: [S.consultaDerm, S.toxina], active: true },
      { id: P.martin, title: "Lic.", first_name: "Martín", last_name: "Acosta", specialty_id: IDS.spec.psico, license: "M.P. 8.841 — Lic. en Psicología", bio: "Psicólogo clínico con orientación cognitivo-conductual.", phone: "5493516000002", email: "martin@aura.demo", color: "#f59e0b", service_ids: [S.psicoterapia], active: true },
      { id: P.camila, title: "", first_name: "Camila", last_name: "Ríos", specialty_id: IDS.spec.depi, license: "Cosmiatra — Operadora láser certificada", bio: "Especialista en depilación definitiva y tratamientos corporales.", phone: "5493516000003", email: "camila@aura.demo", color: "#ec4899", service_ids: [S.depiZona, S.depiPiernas, S.drenaje], active: true },
    ],
    schedules: schedulesSeed(),
    blocks: [
      { id: uid(10, 1), professional_id: P.martin, date_from: addDays(today, 20), date_to: addDays(today, 27), start_time: null, end_time: null, reason: "Vacaciones" },
      { id: uid(10, 2), professional_id: P.lucia, date_from: addDays(today, 3), date_to: addDays(today, 3), start_time: "11:00", end_time: "13:00", reason: "Congreso de dermatología" },
    ],
    insurances: [
      { id: IDS.ins.osde, name: "OSDE", active: true },
      { id: IDS.ins.swiss, name: "Swiss Medical", active: true },
      { id: IDS.ins.galeno, name: "Galeno", active: true },
      { id: IDS.ins.pami, name: "PAMI", active: true },
      { id: IDS.ins.ioma, name: "APROSS", active: true },
    ],
    patients,
    appointments,
    clinical_records,
  };
}
