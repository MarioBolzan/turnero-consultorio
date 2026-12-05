-- =====================================================================
--  Turnero genérico para consultorios — Esquema Supabase / PostgreSQL
--  Tablas, relaciones, reglas anti-solapamiento, RLS, funciones RPC
--  públicas (reserva sin registro) y datos seed del "Centro Integral Aura".
--
--  Uso: Supabase Dashboard → SQL Editor → pegar y ejecutar este archivo
--  completo. Luego crear los usuarios (ver bloque final "USUARIOS").
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Limpieza (permite re-ejecutar el script en un proyecto de pruebas)
-- ---------------------------------------------------------------------
drop table if exists clinical_records cascade;
drop table if exists appointments cascade;
drop table if exists patients cascade;
drop table if exists blocks cascade;
drop table if exists schedules cascade;
drop table if exists profiles cascade;
drop table if exists professionals cascade;
drop table if exists services cascade;
drop table if exists specialties cascade;
drop table if exists insurances cascade;
drop table if exists settings cascade;

-- ---------------------------------------------------------------------
-- TABLAS
-- ---------------------------------------------------------------------
create table settings (
  id                  int primary key default 1 check (id = 1),
  name                text not null,
  tagline             text not null default '',
  logo_url            text,
  accent_color        text not null default '#0d9488',
  address             text not null default '',
  whatsapp            text not null default '',
  email               text not null default '',
  opening_hours       text not null default '',
  slot_step_min       int  not null default 15 check (slot_step_min between 5 and 120),
  booking_window_days int  not null default 21 check (booking_window_days between 1 and 365)
);

create table specialties (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  icon        text not null default 'stethoscope'
);

create table services (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  specialty_id uuid not null references specialties(id) on delete restrict,
  duration_min int  not null check (duration_min between 5 and 480),
  price        numeric(12,2) not null default 0,
  color        text not null default '#0d9488',
  description  text not null default '',
  active       boolean not null default true
);

create table professionals (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default '',
  first_name   text not null,
  last_name    text not null,
  specialty_id uuid not null references specialties(id) on delete restrict,
  license      text not null default '',
  bio          text not null default '',
  phone        text not null default '',
  email        text not null default '',
  color        text not null default '#0d9488',
  service_ids  uuid[] not null default '{}',
  active       boolean not null default true
);

-- Franjas laborales semanales (varias por día permitidas)
create table schedules (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id) on delete cascade,
  weekday         smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time      time not null,
  end_time        time not null,
  check (end_time > start_time)
);
create index on schedules (professional_id, weekday);

-- Bloqueos: vacaciones, ausencias, congresos (día completo si start/end son null)
create table blocks (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id) on delete cascade,
  date_from       date not null,
  date_to         date not null,
  start_time      time,
  end_time        time,
  reason          text not null default '',
  check (date_to >= date_from),
  check ((start_time is null and end_time is null) or (start_time is not null and end_time is not null and end_time > start_time))
);
create index on blocks (professional_id, date_from, date_to);

create table insurances (
  id     uuid primary key default gen_random_uuid(),
  name   text not null unique,
  active boolean not null default true
);

create table patients (
  id            uuid primary key default gen_random_uuid(),
  first_name    text not null,
  last_name     text not null,
  dni           text not null unique,            -- identificador único: evita duplicados
  birth_date    date,
  phone         text not null default '',
  email         text,
  insurance_id  uuid references insurances(id) on delete set null, -- null = Particular
  member_number text,
  allergies     text,
  notes         text,
  created_at    timestamptz not null default now()
);
create index on patients (last_name, first_name);

create table appointments (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  patient_id      uuid not null references patients(id) on delete restrict,
  professional_id uuid not null references professionals(id) on delete restrict,
  service_id      uuid not null references services(id) on delete restrict,
  date            date not null,
  start_time      time not null,
  end_time        time not null,
  status          text not null default 'pendiente'
                  check (status in ('pendiente','confirmado','en_sala','atendido','ausente','cancelado')),
  arrived_at      time,
  payment_status  text not null default 'pendiente' check (payment_status in ('pendiente','senado','abonado')),
  payment_method  text check (payment_method in ('efectivo','transferencia','obra_social','tarjeta')),
  amount          numeric(12,2) not null default 0,
  source          text not null default 'online' check (source in ('online','telefono','presencial')),
  notes           text,
  created_at      timestamptz not null default now(),
  check (end_time > start_time),
  -- CERO SOLAPAMIENTOS a nivel base de datos:
  -- inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente (turnos no cancelados)
  constraint appointments_no_overlap exclude using gist (
    professional_id with =,
    tsrange(date + start_time, date + end_time) with &&
  ) where (status <> 'cancelado')
);
create index on appointments (date, professional_id);
create index on appointments (patient_id);

-- Historia clínica / registro de evolución
create table clinical_records (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references professionals(id) on delete restrict,
  appointment_id  uuid references appointments(id) on delete set null,
  date            date not null default current_date,
  reason          text not null default '',
  evolution       text not null default '',
  indications     text not null default '',
  created_at      timestamptz not null default now()
);
create index on clinical_records (patient_id, date desc);

-- Perfil de cada usuario de Supabase Auth (rol y profesional vinculado)
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  full_name       text not null,
  role            text not null check (role in ('admin','professional')),
  professional_id uuid references professionals(id) on delete set null
);

-- ---------------------------------------------------------------------
-- FUNCIONES AUXILIARES DE SEGURIDAD
-- ---------------------------------------------------------------------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function my_professional_id() returns uuid
language sql stable security definer set search_path = public as $$
  select professional_id from profiles where id = auth.uid() and role = 'professional';
$$;

-- ¿El profesional logueado atiende (o atendió) a este paciente?
create or replace function is_my_patient(p_patient_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from appointments a where a.patient_id = p_patient_id and a.professional_id = my_professional_id());
$$;

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table settings         enable row level security;
alter table specialties      enable row level security;
alter table services         enable row level security;
alter table professionals    enable row level security;
alter table schedules        enable row level security;
alter table blocks           enable row level security;
alter table insurances       enable row level security;
alter table patients         enable row level security;
alter table appointments     enable row level security;
alter table clinical_records enable row level security;
alter table profiles         enable row level security;

-- Catálogo público (lo necesita el portal de reservas sin login)
create policy "settings_read_all"      on settings      for select using (true);
create policy "settings_admin_write"   on settings      for update using (is_admin()) with check (is_admin());
create policy "specialties_read_all"   on specialties   for select using (true);
create policy "specialties_admin_all"  on specialties   for all using (is_admin()) with check (is_admin());
create policy "services_read_all"      on services      for select using (true);
create policy "services_admin_all"     on services      for all using (is_admin()) with check (is_admin());
create policy "professionals_read_all" on professionals for select using (true);
create policy "professionals_admin_all" on professionals for all using (is_admin()) with check (is_admin());
create policy "insurances_read_all"    on insurances    for select using (true);
create policy "insurances_admin_all"   on insurances    for all using (is_admin()) with check (is_admin());

-- Horarios: lectura pública; el admin o el propio profesional los editan
create policy "schedules_read_all" on schedules for select using (true);
create policy "schedules_write_admin_or_owner" on schedules for all
  using (is_admin() or professional_id = my_professional_id())
  with check (is_admin() or professional_id = my_professional_id());

-- Bloqueos: solo staff (el público los consulta vía RPC get_busy_intervals)
create policy "blocks_staff_read" on blocks for select using (is_admin() or professional_id = my_professional_id());
create policy "blocks_write_admin_or_owner" on blocks for all
  using (is_admin() or professional_id = my_professional_id())
  with check (is_admin() or professional_id = my_professional_id());

-- Pacientes: admin todo; profesional solo sus pacientes (lectura)
create policy "patients_admin_all" on patients for all using (is_admin()) with check (is_admin());
create policy "patients_pro_read"  on patients for select using (is_my_patient(id));

-- Turnos: admin todo; profesional ve y actualiza solo su propia agenda
create policy "appointments_admin_all" on appointments for all using (is_admin()) with check (is_admin());
create policy "appointments_pro_read"  on appointments for select using (professional_id = my_professional_id());
create policy "appointments_pro_update" on appointments for update
  using (professional_id = my_professional_id()) with check (professional_id = my_professional_id());

-- Historia clínica: admin lee todo; el profesional lee la de sus pacientes y escribe las propias
create policy "records_admin_all" on clinical_records for all using (is_admin()) with check (is_admin());
create policy "records_pro_read"  on clinical_records for select using (is_my_patient(patient_id));
create policy "records_pro_insert" on clinical_records for insert with check (professional_id = my_professional_id() and is_my_patient(patient_id));
create policy "records_pro_update" on clinical_records for update using (professional_id = my_professional_id()) with check (professional_id = my_professional_id());

-- Perfiles
create policy "profiles_self_read"  on profiles for select using (id = auth.uid() or is_admin());
create policy "profiles_admin_all"  on profiles for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------
-- RPC PÚBLICAS (portal de reservas sin registro)
-- ---------------------------------------------------------------------

-- Intervalos ocupados de un profesional (sin exponer datos de pacientes)
create or replace function get_busy_intervals(p_professional_id uuid, p_from date, p_to date)
returns table (date date, start_time time, end_time time, kind text)
language sql stable security definer set search_path = public as $$
  select a.date, a.start_time, a.end_time, 'appointment'::text
    from appointments a
   where a.professional_id = p_professional_id
     and a.status <> 'cancelado'
     and a.date between p_from and p_to
  union all
  select d::date, coalesce(b.start_time, '00:00'::time), coalesce(b.end_time, '23:59:59'::time), 'block'::text
    from blocks b
    cross join lateral generate_series(greatest(b.date_from, p_from), least(b.date_to, p_to), interval '1 day') d
   where b.professional_id = p_professional_id
     and b.date_to >= p_from and b.date_from <= p_to;
$$;

-- Si el DNI ya existe devuelve solo el nombre de pila (para el saludo "¡Hola de nuevo!")
create or replace function patient_first_name_by_dni(p_dni text)
returns text language sql stable security definer set search_path = public as $$
  select first_name from patients where dni = regexp_replace(p_dni, '\D', '', 'g') limit 1;
$$;

-- Reserva pública atómica: valida servicio/agenda/solapamientos, vincula o crea la ficha por DNI
create or replace function book_appointment(
  p_professional_id uuid,
  p_service_id uuid,
  p_date date,
  p_start_time time,
  p_patient jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_service    services%rowtype;
  v_pro        professionals%rowtype;
  v_end        time;
  v_dni        text := regexp_replace(coalesce(p_patient->>'dni', ''), '\D', '', 'g');
  v_patient_id uuid;
  v_existing   boolean := false;
  v_code       text;
  v_appt_id    uuid;
  v_prefix     text;
begin
  if length(v_dni) < 6 then raise exception 'DNI inválido'; end if;

  select * into v_service from services where id = p_service_id and active;
  if not found then raise exception 'Servicio inexistente o inactivo'; end if;
  select * into v_pro from professionals where id = p_professional_id and active;
  if not found or not (p_service_id = any (v_pro.service_ids)) then raise exception 'El profesional no realiza este servicio'; end if;

  v_end := p_start_time + make_interval(mins => v_service.duration_min);
  if p_date < current_date or (p_date = current_date and p_start_time < localtime) then raise exception 'Horario en el pasado'; end if;

  -- dentro de una franja laboral
  if not exists (
    select 1 from schedules s
     where s.professional_id = p_professional_id and s.weekday = extract(dow from p_date)
       and p_start_time >= s.start_time and v_end <= s.end_time
  ) then raise exception 'Horario fuera de la agenda del profesional'; end if;

  -- serializar reservas concurrentes del mismo profesional y día
  perform pg_advisory_xact_lock(hashtext(p_professional_id::text || p_date::text));

  if exists (
    select 1 from get_busy_intervals(p_professional_id, p_date, p_date) b
     where p_start_time < b.end_time and v_end > b.start_time
  ) then raise exception 'Horario ocupado'; end if;

  select id into v_patient_id from patients where dni = v_dni;
  if found then
    v_existing := true;
    update patients set
      phone = coalesce(nullif(p_patient->>'phone', ''), phone),
      email = coalesce(nullif(p_patient->>'email', ''), email)
    where id = v_patient_id;
  else
    if coalesce(p_patient->>'first_name', '') = '' or coalesce(p_patient->>'last_name', '') = '' then
      raise exception 'Nombre y apellido son obligatorios';
    end if;
    insert into patients (first_name, last_name, dni, birth_date, phone, email, insurance_id, member_number, allergies)
    values (
      p_patient->>'first_name', p_patient->>'last_name', v_dni,
      nullif(p_patient->>'birth_date', '')::date,
      coalesce(p_patient->>'phone', ''),
      nullif(p_patient->>'email', ''),
      nullif(p_patient->>'insurance_id', '')::uuid,
      nullif(p_patient->>'member_number', ''),
      nullif(p_patient->>'allergies', '')
    ) returning id into v_patient_id;
  end if;

  -- prefijo del código: 3 primeras letras de la última palabra del nombre del centro (ej. "Aura" → AUR)
  select upper(left(regexp_replace((regexp_split_to_array(trim(name), '\s+'))[array_length(regexp_split_to_array(trim(name), '\s+'), 1)], '[^A-Za-z]', '', 'g'), 3))
    into v_prefix from settings where id = 1;
  v_code := coalesce(nullif(v_prefix, ''), 'TRN') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5));

  insert into appointments (code, patient_id, professional_id, service_id, date, start_time, end_time, status, source)
  values (v_code, v_patient_id, p_professional_id, p_service_id, p_date, p_start_time, v_end, 'pendiente', 'online')
  returning id into v_appt_id;

  return jsonb_build_object('code', v_code, 'appointment_id', v_appt_id, 'existing_patient', v_existing);
exception
  when exclusion_violation then raise exception 'Horario ocupado';
end;
$$;

grant execute on function get_busy_intervals(uuid, date, date) to anon, authenticated;
grant execute on function patient_first_name_by_dni(text) to anon, authenticated;
grant execute on function book_appointment(uuid, uuid, date, time, jsonb) to anon, authenticated;

-- Tiempo real para la sala de espera
do $$ begin
  alter publication supabase_realtime add table appointments, patients;
exception when others then null; end $$;

-- @@SEED@@ (todo lo que sigue se genera con: npm run db:seed-sql)

-- ---------------------------------------------------------------------
-- SEED: Centro Integral Aura — Salud & Estética
-- ---------------------------------------------------------------------
insert into settings (id, name, tagline, logo_url, accent_color, address, whatsapp, email, opening_hours, slot_step_min, booking_window_days) values
  (1, 'Centro Integral Aura', 'Salud & Estética', null, '#0d9488', 'Av. Rafael Núñez 4520, Cerro de las Rosas, Córdoba', '5493510000000', 'turnos@centroaura.com.ar', 'Lunes a viernes de 9 a 20 hs · Sábados de 9 a 14 hs', 15, 21);
insert into specialties (id, name, description, icon) values
  ('00000000-0000-4000-8001-000000000001', 'Dermatología & Medicina Estética', 'Consultas dermatológicas y tratamientos faciales.', 'sparkles'),
  ('00000000-0000-4000-8001-000000000002', 'Psicología', 'Terapia individual para adolescentes y adultos.', 'brain'),
  ('00000000-0000-4000-8001-000000000003', 'Depilación Láser & Estética Corporal', 'Láser diodo, drenaje linfático y modelado corporal.', 'zap'),
  ('00000000-0000-4000-8001-000000000004', 'Kinesiología', 'Rehabilitación y fisioterapia (próximamente).', 'activity');
insert into services (id, name, specialty_id, duration_min, price, color, description, active) values
  ('00000000-0000-4000-8002-000000000001', 'Consulta dermatológica', '00000000-0000-4000-8001-000000000001', 30, 25000, '#0ea5e9', 'Evaluación de piel, lunares y control dermatoscópico.', true),
  ('00000000-0000-4000-8002-000000000002', 'Aplicación de toxina botulínica', '00000000-0000-4000-8001-000000000001', 30, 180000, '#8b5cf6', 'Tratamiento de arrugas de expresión (incluye control a los 15 días).', true),
  ('00000000-0000-4000-8002-000000000003', 'Sesión de psicoterapia', '00000000-0000-4000-8001-000000000002', 45, 30000, '#f59e0b', 'Sesión individual presencial.', true),
  ('00000000-0000-4000-8002-000000000004', 'Depilación láser — zona pequeña', '00000000-0000-4000-8001-000000000003', 20, 15000, '#ec4899', 'Axilas, bozo, mentón o cavado.', true),
  ('00000000-0000-4000-8002-000000000005', 'Depilación láser — piernas completas', '00000000-0000-4000-8001-000000000003', 40, 35000, '#f43f5e', 'Láser diodo de última generación.', true),
  ('00000000-0000-4000-8002-000000000006', 'Drenaje linfático manual', '00000000-0000-4000-8001-000000000003', 60, 28000, '#10b981', 'Técnica Vodder, cuerpo completo.', true);
insert into professionals (id, title, first_name, last_name, specialty_id, license, bio, phone, email, color, service_ids, active) values
  ('00000000-0000-4000-8003-000000000001', 'Dra.', 'Lucía', 'Fernández', '00000000-0000-4000-8001-000000000001', 'M.P. 34.512 — Especialista en Dermatología', 'Médica dermatóloga (UNC) con 12 años de experiencia en medicina estética.', '5493516000001', 'lucia@aura.demo', '#0ea5e9', array['00000000-0000-4000-8002-000000000001','00000000-0000-4000-8002-000000000002']::uuid[], true),
  ('00000000-0000-4000-8003-000000000002', 'Lic.', 'Martín', 'Acosta', '00000000-0000-4000-8001-000000000002', 'M.P. 8.841 — Lic. en Psicología', 'Psicólogo clínico con orientación cognitivo-conductual.', '5493516000002', 'martin@aura.demo', '#f59e0b', array['00000000-0000-4000-8002-000000000003']::uuid[], true),
  ('00000000-0000-4000-8003-000000000003', '', 'Camila', 'Ríos', '00000000-0000-4000-8001-000000000003', 'Cosmiatra — Operadora láser certificada', 'Especialista en depilación definitiva y tratamientos corporales.', '5493516000003', 'camila@aura.demo', '#ec4899', array['00000000-0000-4000-8002-000000000004','00000000-0000-4000-8002-000000000005','00000000-0000-4000-8002-000000000006']::uuid[], true);
insert into schedules (id, professional_id, weekday, start_time, end_time) values
  ('00000000-0000-4000-8006-000000000001', '00000000-0000-4000-8003-000000000001', 1, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000002', '00000000-0000-4000-8003-000000000001', 2, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000003', '00000000-0000-4000-8003-000000000001', 3, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000004', '00000000-0000-4000-8003-000000000001', 4, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000005', '00000000-0000-4000-8003-000000000001', 5, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000006', '00000000-0000-4000-8003-000000000001', 2, '15:00', '19:00'),
  ('00000000-0000-4000-8006-000000000007', '00000000-0000-4000-8003-000000000001', 4, '15:00', '19:00'),
  ('00000000-0000-4000-8006-000000000008', '00000000-0000-4000-8003-000000000001', 6, '09:00', '12:00'),
  ('00000000-0000-4000-8006-000000000009', '00000000-0000-4000-8003-000000000002', 1, '14:00', '20:00'),
  ('00000000-0000-4000-8006-000000000010', '00000000-0000-4000-8003-000000000002', 2, '14:00', '20:00'),
  ('00000000-0000-4000-8006-000000000011', '00000000-0000-4000-8003-000000000002', 3, '14:00', '20:00'),
  ('00000000-0000-4000-8006-000000000012', '00000000-0000-4000-8003-000000000002', 4, '14:00', '20:00'),
  ('00000000-0000-4000-8006-000000000013', '00000000-0000-4000-8003-000000000002', 5, '14:00', '20:00'),
  ('00000000-0000-4000-8006-000000000014', '00000000-0000-4000-8003-000000000002', 2, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000015', '00000000-0000-4000-8003-000000000002', 6, '09:00', '13:00'),
  ('00000000-0000-4000-8006-000000000016', '00000000-0000-4000-8003-000000000003', 1, '10:00', '14:00'),
  ('00000000-0000-4000-8006-000000000017', '00000000-0000-4000-8003-000000000003', 2, '10:00', '14:00'),
  ('00000000-0000-4000-8006-000000000018', '00000000-0000-4000-8003-000000000003', 3, '10:00', '14:00'),
  ('00000000-0000-4000-8006-000000000019', '00000000-0000-4000-8003-000000000003', 4, '10:00', '14:00'),
  ('00000000-0000-4000-8006-000000000020', '00000000-0000-4000-8003-000000000003', 5, '10:00', '14:00'),
  ('00000000-0000-4000-8006-000000000021', '00000000-0000-4000-8003-000000000003', 1, '16:00', '20:00'),
  ('00000000-0000-4000-8006-000000000022', '00000000-0000-4000-8003-000000000003', 2, '16:00', '20:00'),
  ('00000000-0000-4000-8006-000000000023', '00000000-0000-4000-8003-000000000003', 3, '16:00', '20:00'),
  ('00000000-0000-4000-8006-000000000024', '00000000-0000-4000-8003-000000000003', 4, '16:00', '20:00'),
  ('00000000-0000-4000-8006-000000000025', '00000000-0000-4000-8003-000000000003', 5, '16:00', '20:00'),
  ('00000000-0000-4000-8006-000000000026', '00000000-0000-4000-8003-000000000003', 6, '10:00', '14:00');
insert into blocks (id, professional_id, date_from, date_to, start_time, end_time, reason) values
  ('00000000-0000-4000-8010-000000000001', '00000000-0000-4000-8003-000000000002', current_date + 20, current_date + 27, null, null, 'Vacaciones'),
  ('00000000-0000-4000-8010-000000000002', '00000000-0000-4000-8003-000000000001', current_date + 3, current_date + 3, '11:00', '13:00', 'Congreso de dermatología');
insert into insurances (id, name, active) values
  ('00000000-0000-4000-8004-000000000001', 'OSDE', true),
  ('00000000-0000-4000-8004-000000000002', 'Swiss Medical', true),
  ('00000000-0000-4000-8004-000000000003', 'Galeno', true),
  ('00000000-0000-4000-8004-000000000004', 'PAMI', true),
  ('00000000-0000-4000-8004-000000000005', 'APROSS', true);
insert into patients (id, first_name, last_name, dni, birth_date, phone, email, insurance_id, member_number, allergies, notes, created_at) values
  ('00000000-0000-4000-8005-000000000001', 'Valentina', 'Gómez', '35123456', '1990-04-12', '5493511111111', 'valen.gomez@mail.com', '00000000-0000-4000-8004-000000000001', '61-123456-01', 'Alergia a la penicilina', 'Piel sensible, fototipo II.', (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8005-000000000002', 'Juan Pablo', 'Martínez', '28987654', '1982-09-30', '5493512222222', 'jpmartinez@mail.com', '00000000-0000-4000-8004-000000000002', 'SM-8890221', null, 'Prefiere turnos después de las 18 hs.', (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8005-000000000003', 'Carolina', 'López', '40555123', '1997-01-22', '5493513333333', 'caro.lopez@mail.com', null, null, 'Látex', 'Fototipo III. Tratamiento de depilación en curso (sesión 4 de 8).', (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8005-000000000004', 'Diego', 'Sánchez', '31444777', '1985-06-15', '5493514444444', null, '00000000-0000-4000-8004-000000000003', 'GA-55120-3', null, null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8005-000000000005', 'Florencia', 'Ruiz', '38222999', '1994-11-03', '5493515555555', 'flor.ruiz@mail.com', '00000000-0000-4000-8004-000000000001', '61-998877-02', 'AINEs (ibuprofeno)', 'Embarazo descartado. Consultar antes de tratamientos con láser.', (current_date + -60)::timestamptz + time '10:00:00');
insert into appointments (id, code, patient_id, professional_id, service_id, date, start_time, end_time, status, arrived_at, payment_status, payment_method, amount, source, notes, created_at) values
  ('00000000-0000-4000-8007-000000000001', 'AUR-1001', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000001', current_date + 0, '09:00', '09:30', 'atendido', '08:52', 'abonado', 'obra_social', 25000, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000002', 'AUR-1002', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000002', current_date + 0, '09:30', '10:00', 'atendido', '09:25', 'abonado', 'tarjeta', 180000, 'telefono', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000003', 'AUR-1003', '00000000-0000-4000-8005-000000000004', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000001', current_date + 0, '10:30', '11:00', 'en_sala', '10:21', 'senado', 'transferencia', 10000, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000004', 'AUR-1004', '00000000-0000-4000-8005-000000000002', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000001', current_date + 0, '11:00', '11:30', 'confirmado', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000005', 'AUR-1005', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000001', current_date + 0, '12:00', '12:30', 'pendiente', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000006', 'AUR-1006', '00000000-0000-4000-8005-000000000002', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 0, '09:00', '09:45', 'atendido', '08:58', 'abonado', 'efectivo', 30000, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000007', 'AUR-1007', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 0, '10:00', '10:45', 'en_sala', '09:50', 'pendiente', null, 0, 'presencial', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000008', 'AUR-1008', '00000000-0000-4000-8005-000000000004', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 0, '11:00', '11:45', 'confirmado', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000009', 'AUR-1009', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 0, '12:00', '12:45', 'ausente', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000010', 'AUR-1010', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000005', current_date + 0, '10:00', '10:40', 'atendido', '09:55', 'abonado', 'transferencia', 35000, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000011', 'AUR-1011', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000004', current_date + 0, '10:40', '11:00', 'confirmado', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000012', 'AUR-1012', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000006', current_date + 0, '11:00', '12:00', 'pendiente', null, 'pendiente', null, 0, 'telefono', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000013', 'AUR-1013', '00000000-0000-4000-8005-000000000002', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000004', current_date + 0, '12:20', '12:40', 'cancelado', null, 'pendiente', null, 0, 'online', 'Canceló por WhatsApp.', (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000014', 'AUR-1014', '00000000-0000-4000-8005-000000000002', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000001', current_date + 1, '09:00', '09:30', 'confirmado', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000015', 'AUR-1015', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000001', '00000000-0000-4000-8002-000000000002', current_date + 1, '10:00', '10:30', 'pendiente', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000016', 'AUR-1016', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 1, '14:00', '14:45', 'confirmado', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000017', 'AUR-1017', '00000000-0000-4000-8005-000000000004', '00000000-0000-4000-8003-000000000002', '00000000-0000-4000-8002-000000000003', current_date + 1, '15:00', '15:45', 'pendiente', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000018', 'AUR-1018', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000005', current_date + 1, '10:00', '10:40', 'confirmado', null, 'senado', 'transferencia', 15000, 'online', null, (current_date + -60)::timestamptz + time '10:00:00'),
  ('00000000-0000-4000-8007-000000000019', 'AUR-1019', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000003', '00000000-0000-4000-8002-000000000004', current_date + 1, '16:00', '16:20', 'pendiente', null, 'pendiente', null, 0, 'online', null, (current_date + -60)::timestamptz + time '10:00:00');
insert into clinical_records (id, patient_id, professional_id, appointment_id, date, reason, evolution, indications, created_at) values
  ('00000000-0000-4000-8008-000000000001', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000001', null, current_date + -45, 'Control de lunares', 'Dermatoscopía de 12 lesiones pigmentadas. Sin criterios de malignidad. Nevo en dorso con leve asimetría: se registra fotografía de control.', 'Protector solar FPS 50 diario. Control en 6 meses.', (current_date + -45)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000002', '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8003-000000000002', null, current_date + -20, 'Sesión 3 — ansiedad laboral', 'Refiere mejor manejo de situaciones de estrés. Se trabajó técnica de respiración diafragmática y registro de pensamientos automáticos.', 'Continuar con registro diario. Próxima sesión: abordar hábitos de sueño.', (current_date + -20)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000003', '00000000-0000-4000-8005-000000000002', '00000000-0000-4000-8003-000000000002', null, current_date + -14, 'Sesión 5 — duelo', 'Evolución favorable. Retomó actividades sociales. Se exploran recursos de afrontamiento.', 'Sesiones quincenales a partir del próximo mes.', (current_date + -14)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000004', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000003', null, current_date + -60, 'Depilación láser — sesión 2', 'Zona: piernas completas. Láser diodo 808 nm. Fluencia 18 J/cm², pulso 30 ms. Fototipo III. Tolerancia buena, eritema leve perifolicular.', 'Evitar sol 48 hs. Aplicar aloe vera. Próxima sesión en 6 semanas.', (current_date + -60)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000005', '00000000-0000-4000-8005-000000000003', '00000000-0000-4000-8003-000000000003', null, current_date + -30, 'Depilación láser — sesión 3', 'Zona: piernas completas. Fluencia 20 J/cm², pulso 30 ms. Reducción visible del vello (~40%).', 'Mismos cuidados. Sesión 4 en 6 semanas.', (current_date + -30)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000006', '00000000-0000-4000-8005-000000000004', '00000000-0000-4000-8003-000000000001', null, current_date + -90, 'Consulta por acné adulto', 'Lesiones papulopustulosas en zona mandibular. Se indica tratamiento tópico.', 'Adapaleno 0,1% gel nocturno. Limpiador suave. Control en 8 semanas.', (current_date + -90)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000007', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000001', null, current_date + -35, 'Evaluación para toxina botulínica', 'Arrugas dinámicas en entrecejo y frente. Sin contraindicaciones. Alergia a AINEs registrada.', 'Se agenda aplicación. No usar ibuprofeno; en caso de dolor, paracetamol.', (current_date + -35)::timestamptz + time '12:00:00'),
  ('00000000-0000-4000-8008-000000000008', '00000000-0000-4000-8005-000000000005', '00000000-0000-4000-8003-000000000002', null, current_date + -10, 'Primera entrevista', 'Motivo de consulta: dificultades para conciliar el sueño y preocupación persistente. Se acuerda encuadre semanal.', 'Diario de sueño durante 2 semanas.', (current_date + -10)::timestamptz + time '12:00:00');

-- ---------------------------------------------------------------------
-- USUARIOS (paso manual)
-- 1) Supabase → Authentication → Users → "Add user" con estos emails
--    (contraseña sugerida: demo1234) y "Auto Confirm User":
--      recepcion@aura.demo    Recepción / Admin
--      lucia@aura.demo        Dra. Lucía Fernández
--      martin@aura.demo       Lic. Martín Acosta
--      camila@aura.demo       Camila Ríos
-- 2) Ejecutar este bloque para vincularlos a su rol:
-- ---------------------------------------------------------------------
insert into profiles (id, full_name, role, professional_id)
select u.id, v.full_name, v.role, v.professional_id
  from auth.users u
  join (values
    ('recepcion@aura.demo', 'Sofía Paz (Recepción)', 'admin', null::uuid),
    ('lucia@aura.demo', 'Dra. Lucía Fernández', 'professional', '00000000-0000-4000-8003-000000000001'::uuid),
    ('martin@aura.demo', 'Lic. Martín Acosta', 'professional', '00000000-0000-4000-8003-000000000002'::uuid),
    ('camila@aura.demo', 'Camila Ríos', 'professional', '00000000-0000-4000-8003-000000000003'::uuid)
  ) as v(email, full_name, role, professional_id) on v.email = u.email
on conflict (id) do update set full_name = excluded.full_name, role = excluded.role, professional_id = excluded.professional_id;
