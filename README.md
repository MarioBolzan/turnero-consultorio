# Turnero genérico para consultorios — Centro Integral Aura

Sistema web multi-rubro de **turnos online, agenda y ficha de pacientes / historia clínica** para consultorios (medicina, psicología, estética, depilación, kinesiología). Listo para demo comercial: funciona al instante en **modo demo** (datos en el navegador) y en producción con **Supabase**.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui (Radix) · Lucide · Supabase (`@supabase/supabase-js` + `@supabase/ssr`).

## Arranque rápido

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build de producción
```

Sin credenciales de Supabase en `.env.local` la app arranca en **modo demo** (banner amarillo arriba).

## Vistas

| Ruta | Rol | Qué hace |
|---|---|---|
| `/` | Paciente (sin registro) | Wizard: especialidad → servicio o profesional → día y horario libre → datos y confirmación. Código de reserva + botón “Confirmar turno por WhatsApp”. Si el DNI ya existe, el turno se vincula a la ficha existente. |
| `/login` | Equipo | Email/contraseña + **acceso rápido demo por rol**. |
| `/admin` | Recepción / Admin | Tablero del día (KPIs, sala de espera, acciones de 1 clic: Confirmar → Llegó → Atendido, Cobrar, recordatorio WhatsApp), agenda diaria multi-profesional y semanal, turnos manuales con búsqueda/alta rápida de paciente, reprogramación y cancelación, ABMC de pacientes, profesionales (servicios, horarios, bloqueos), servicios, especialidades, obras sociales y configuración del centro (nombre, logo, color de acento, dirección, WhatsApp, horarios). |
| `/profesional` | Profesional | “Mi agenda de hoy” con el paciente en sala destacado, ficha + historia clínica con carga de evolución y “Finalizar atención”, “Mis pacientes”, “Mis horarios” (franjas por día y bloqueos por vacaciones). Solo ve su propia agenda. |

## Credenciales demo

Contraseña de todos: **`demo1234`**

| Rol | Email |
|---|---|
| Recepción / Admin | `recepcion@aura.demo` |
| Dra. Lucía Fernández (Dermatología / Estética, 30′) | `lucia@aura.demo` |
| Lic. Martín Acosta (Psicología, 45′) | `martin@aura.demo` |
| Camila Ríos (Depilación láser & Corporal, 20/40/60′) | `camila@aura.demo` |

En modo demo los datos se guardan en `localStorage` y se re-siembran cada día (botón “Reiniciar datos demo” en el panel). Las pestañas abiertas se sincronizan entre sí (recepción ↔ profesional).

## Motor de disponibilidad

`src/lib/availability.ts` calcula los horarios libres cruzando:
1. Franjas laborales del profesional para ese día de la semana (admite varias por día).
2. Duración exacta del servicio.
3. Turnos no cancelados + bloqueos, con la regla de **cero solapamientos**: `inicio_nuevo < fin_existente AND fin_nuevo > inicio_existente`.

En Supabase además hay una **exclusion constraint** (`btree_gist`) que impide solapamientos a nivel base de datos y una RPC `book_appointment` atómica con lock por profesional/día.

## Pasar a producción con Supabase

1. Crear un proyecto en Supabase.
2. SQL Editor → ejecutar `supabase/schema.sql` completo (tablas, RLS, RPC públicas y seed del Centro Aura con fechas relativas a hoy).
3. Authentication → Users → crear los 4 usuarios de la tabla (con “Auto Confirm”) y volver a ejecutar el bloque final `insert into profiles …` del script.
4. Completar `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
5. `npm run build && npm start` (o deploy en Vercel con esas dos variables).

**Seguridad (RLS):** el público solo lee el catálogo (servicios, profesionales, horarios) y reserva vía RPC `security definer` que expone intervalos ocupados sin datos personales. El profesional ve solo sus turnos, sus pacientes y sus historias clínicas; el admin ve todo.

Si cambiás el seed (`src/lib/seed.ts`), regenerá el SQL con `npm run db:seed-sql`.

## Estructura

```
src/app/                 rutas (/, /login, /admin/*, /profesional)
src/components/public    wizard de reserva
src/components/admin     layout del panel
src/components/shared    turnos, ficha clínica, horarios, agenda (grilla)
src/components/ui        componentes shadcn/ui
src/lib/                 tipos, store (demo/Supabase), motor de disponibilidad, seed
supabase/schema.sql      esquema + RLS + RPC + seed
```
