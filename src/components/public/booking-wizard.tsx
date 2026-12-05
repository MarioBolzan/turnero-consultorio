"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, CalendarCheck2, CalendarDays, Check, CheckCircle2, Clock, IdCard, LayoutGrid, Loader2, LogIn, MapPin, MessageCircle, Phone, Stethoscope, UserRound, Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { BusyInterval } from "@/lib/availability";
import { addDays, formatDateLong, formatDayChip, todayISO, toMinutes } from "@/lib/time";
import { money, proName, waLink } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brand } from "@/components/brand";
import { SpecialtyIcon } from "@/components/specialty-icon";
import { DemoBanner } from "@/components/demo-banner";
import { FullLoading } from "@/components/loading";
import { cn } from "@/lib/utils";
import type { Professional, Service } from "@/lib/types";

const STEPS = ["Especialidad", "Servicio", "Fecha y hora", "Tus datos"];

interface PatientForm {
  dni: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  phone: string;
  email: string;
  insurance_id: string; // "particular" o id
  member_number: string;
  allergies: string;
}

const EMPTY_FORM: PatientForm = { dni: "", first_name: "", last_name: "", birth_date: "", phone: "", email: "", insurance_id: "particular", member_number: "", allergies: "" };

export function BookingWizard() {
  const { data, ready, getBusy, getSlots, checkDni, bookPublic } = useStore();
  const [step, setStep] = React.useState(0);
  const [specialtyId, setSpecialtyId] = React.useState<string | null>(null); // null = todas
  const [serviceId, setServiceId] = React.useState<string | null>(null);
  const [professionalId, setProfessionalId] = React.useState<string | null>(null);
  const [pickedDate, setDate] = React.useState<string | null>(null);
  const [time, setTime] = React.useState<string | null>(null);
  const [busyState, setBusy] = React.useState<{ key: string; list: BusyInterval[] } | null>(null);
  const [form, setForm] = React.useState<PatientForm>(EMPTY_FORM);
  const [known, setKnown] = React.useState<{ first_name: string } | null>(null);
  const [checkingDni, setCheckingDni] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<{ code: string; existing: boolean } | null>(null);

  const s = data.settings;
  const activePros = data.professionals.filter((p) => p.active);
  const bookableServices = data.services.filter((sv) => sv.active && activePros.some((p) => p.service_ids.includes(sv.id)));
  const specialties = data.specialties.filter((sp) => bookableServices.some((sv) => sv.specialty_id === sp.id));
  const service = data.services.find((x) => x.id === serviceId) ?? null;
  const professional = data.professionals.find((x) => x.id === professionalId) ?? null;
  const today = todayISO();
  const windowDays = s.booking_window_days || 21;
  const lastDay = addDays(today, windowDays - 1);

  // cargar ocupación del profesional para toda la ventana de reserva
  React.useEffect(() => {
    if (!professionalId || step < 2) return;
    let alive = true;
    getBusy(professionalId, today, lastDay)
      .then((b) => alive && setBusy({ key: professionalId, list: b }))
      .catch((e) => toast.error(e.message));
    return () => {
      alive = false;
    };
  }, [professionalId, step, today, lastDay, getBusy, data.appointments]);

  const busy = busyState && busyState.key === professionalId ? busyState.list : null;
  const days = React.useMemo(() => {
    if (!busy || !professionalId || !serviceId) return [];
    return Array.from({ length: windowDays }, (_, i) => {
      const d = addDays(today, i);
      return { date: d, slots: getSlots(professionalId, serviceId, d, busy) };
    });
  }, [busy, professionalId, serviceId, windowDays, today, getSlots]);

  // si el día elegido no tiene lugar (o no se eligió), se preselecciona el primero disponible
  const date = step >= 3 ? pickedDate : days.find((d) => d.date === pickedDate)?.slots.length ? pickedDate : days.find((d) => d.slots.length)?.date ?? null;

  if (!ready) return <FullLoading />;

  const servicesInScope = bookableServices.filter((sv) => !specialtyId || sv.specialty_id === specialtyId);
  const prosInScope = activePros.filter((p) => !specialtyId || p.service_ids.some((id) => servicesInScope.some((sv) => sv.id === id)));
  const prosForService = (sv: Service) => activePros.filter((p) => p.service_ids.includes(sv.id));

  function choose(sv: Service, pro: Professional) {
    setServiceId(sv.id);
    setProfessionalId(pro.id);
    setDate(null);
    setTime(null);
    setStep(2);
  }

  async function onDniBlur() {
    const dni = form.dni.replace(/\D/g, "");
    if (dni.length < 6) return setKnown(null);
    setCheckingDni(true);
    try {
      const r = await checkDni(dni);
      setKnown(r.exists ? { first_name: r.first_name ?? "" } : null);
    } finally {
      setCheckingDni(false);
    }
  }

  const formValid = (() => {
    const dniOk = form.dni.replace(/\D/g, "").length >= 6;
    if (!dniOk || form.phone.replace(/\D/g, "").length < 8) return false;
    if (known) return true;
    return form.first_name.trim() && form.last_name.trim();
  })();

  async function submit() {
    if (!service || !professional || !date || !time) return;
    setSubmitting(true);
    try {
      const r = await bookPublic({
        professional_id: professional.id,
        service_id: service.id,
        date,
        start_time: time,
        patient: {
          dni: form.dni,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          birth_date: form.birth_date || null,
          phone: form.phone.replace(/\D/g, ""),
          email: form.email.trim() || null,
          insurance_id: form.insurance_id === "particular" ? null : form.insurance_id,
          member_number: form.member_number.trim() || null,
          allergies: form.allergies.trim() || null,
          notes: null,
        },
      });
      setResult({ code: r.code, existing: r.existing_patient });
      setStep(4);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error((e as Error).message);
      setStep(2);
      setTime(null);
    } finally {
      setSubmitting(false);
    }
  }

  function restart() {
    setStep(0);
    setSpecialtyId(null);
    setServiceId(null);
    setProfessionalId(null);
    setDate(null);
    setTime(null);
    setForm(EMPTY_FORM);
    setKnown(null);
    setResult(null);
  }

  const dayInfo = days.find((d) => d.date === date);
  const morning = dayInfo?.slots.filter((t) => toMinutes(t) < 13 * 60) ?? [];
  const afternoon = dayInfo?.slots.filter((t) => toMinutes(t) >= 13 * 60) ?? [];
  const patientLabel = known ? form.first_name || known.first_name : form.first_name;

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[color-mix(in_oklab,var(--primary)_7%,white)] via-white to-white">
      <DemoBanner />
      <header className="border-b bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 sticky top-0 z-30">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Brand />
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href="/login"><LogIn /> <span className="hidden sm:inline">Acceso equipo</span></Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16">
        {step < 4 && (
          <section className="pt-8 pb-6">
            <p className="text-primary text-sm font-medium">Reservá online en 1 minuto</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Pedí tu turno, sin registrarte</h1>
            <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{s.address}</span>
              <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{s.opening_hours}</span>
            </div>
            <Stepper step={step} onJump={(i) => i < step && setStep(i)} />
          </section>
        )}

        {/* Resumen compacto */}
        {step > 1 && step < 4 && service && professional && (
          <div className="bg-white mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border p-3 text-sm shadow-xs">
            <span className="inline-flex items-center gap-1.5 font-medium"><span className="size-2.5 rounded-full" style={{ background: service.color }} />{service.name}</span>
            <span className="text-muted-foreground inline-flex items-center gap-1"><UserRound className="size-3.5" />{proName(professional)}</span>
            <span className="text-muted-foreground inline-flex items-center gap-1"><Clock className="size-3.5" />{service.duration_min} min</span>
            {date && time && step === 3 && <span className="text-muted-foreground inline-flex items-center gap-1"><CalendarDays className="size-3.5" />{formatDateLong(date)} · {time} hs</span>}
          </div>
        )}

        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <OptionCard
              active={specialtyId === null}
              onClick={() => { setSpecialtyId(null); setStep(1); }}
              icon={<LayoutGrid className="size-5" />}
              title="Ver todos los servicios"
              subtitle={`${bookableServices.length} tratamientos disponibles`}
            />
            {specialties.map((sp) => (
              <OptionCard
                key={sp.id}
                active={specialtyId === sp.id}
                onClick={() => { setSpecialtyId(sp.id); setStep(1); }}
                icon={<SpecialtyIcon name={sp.icon} className="size-5" />}
                title={sp.name}
                subtitle={sp.description}
              />
            ))}
          </div>
        )}

        {step === 1 && (
          <div>
            <Tabs defaultValue="servicio">
              <TabsList className="mb-3 w-full sm:w-auto">
                <TabsTrigger value="servicio"><Sparkles />Por tratamiento</TabsTrigger>
                <TabsTrigger value="profesional"><Stethoscope />Por profesional</TabsTrigger>
              </TabsList>
              <TabsContent value="servicio" className="grid gap-3">
                {servicesInScope.map((sv) => {
                  const pros = prosForService(sv);
                  return (
                    <div key={sv.id} className="bg-white rounded-xl border p-4 shadow-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex gap-3">
                          <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: sv.color }} />
                          <div>
                            <div className="font-medium">{sv.name}</div>
                            <div className="text-muted-foreground text-sm">{sv.description}</div>
                          </div>
                        </div>
                        <div className="text-right text-sm">
                          <div className="font-semibold">{money(sv.price)}</div>
                          <div className="text-muted-foreground inline-flex items-center gap-1"><Clock className="size-3" />{sv.duration_min} min</div>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 pl-5">
                        {pros.map((p) => (
                          <Button key={p.id} variant="outline" size="sm" onClick={() => choose(sv, p)}>
                            {pros.length > 1 ? proName(p) : <>Elegir horario con {proName(p)}</>} <ArrowRight />
                          </Button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </TabsContent>
              <TabsContent value="profesional" className="grid gap-3">
                {prosInScope.map((p) => (
                  <div key={p.id} className="bg-white rounded-xl border p-4 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="grid size-11 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: p.color }}>
                        {p.first_name[0]}{p.last_name[0]}
                      </div>
                      <div>
                        <div className="font-medium">{proName(p)}</div>
                        <div className="text-muted-foreground text-xs">{data.specialties.find((x) => x.id === p.specialty_id)?.name} · {p.license}</div>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {bookableServices.filter((sv) => p.service_ids.includes(sv.id) && (!specialtyId || sv.specialty_id === specialtyId)).map((sv) => (
                        <button key={sv.id} onClick={() => choose(sv, p)} className="hover:border-primary hover:bg-accent flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition">
                          <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: sv.color }} />{sv.name}</span>
                          <span className="text-muted-foreground">{sv.duration_min} min · {money(sv.price)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </TabsContent>
            </Tabs>
            <BackButton onClick={() => setStep(0)} />
          </div>
        )}

        {step === 2 && (
          <div>
            {!busy ? (
              <FullLoading label="Calculando disponibilidad…" />
            ) : (
              <>
                <Label className="mb-2">Elegí el día</Label>
                <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2">
                  {days.map((d) => {
                    const chip = formatDayChip(d.date);
                    const disabled = d.slots.length === 0;
                    const active = d.date === date;
                    return (
                      <button
                        key={d.date}
                        disabled={disabled}
                        onClick={() => { setDate(d.date); setTime(null); }}
                        className={cn(
                          "flex w-16 shrink-0 snap-start cursor-pointer flex-col items-center rounded-xl border bg-white py-2 transition",
                          active && "border-primary bg-primary text-primary-foreground shadow-md",
                          !active && !disabled && "hover:border-primary",
                          disabled && "cursor-not-allowed opacity-35"
                        )}
                      >
                        <span className="text-[11px] uppercase">{chip.weekday}</span>
                        <span className="text-xl font-semibold">{chip.day}</span>
                        <span className="text-[11px]">{chip.month}</span>
                      </button>
                    );
                  })}
                </div>
                {days.every((d) => !d.slots.length) && (
                  <p className="text-muted-foreground mt-4 rounded-lg border border-dashed p-6 text-center text-sm">No hay horarios disponibles en los próximos {windowDays} días. Escribinos por WhatsApp y te ayudamos.</p>
                )}
                {date && dayInfo && (
                  <div className="mt-5 space-y-4">
                    <p className="text-sm font-medium">{formatDateLong(date)} · {dayInfo.slots.length} horarios libres</p>
                    {[["Mañana", morning], ["Tarde", afternoon]].map(([label, list]) =>
                      (list as string[]).length ? (
                        <div key={label as string}>
                          <div className="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wide">{label as string}</div>
                          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                            {(list as string[]).map((t) => (
                              <button
                                key={t}
                                onClick={() => { setDate(date); setTime(t); }}
                                className={cn("cursor-pointer rounded-lg border bg-white py-2 text-sm font-medium tabular-nums transition", t === time ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null
                    )}
                  </div>
                )}
                <div className="mt-6 flex items-center justify-between">
                  <BackButton onClick={() => setStep(1)} inline />
                  <Button size="lg" disabled={!time} onClick={() => setStep(3)}>Continuar <ArrowRight /></Button>
                </div>
              </>
            )}
          </div>
        )}

        {step === 3 && service && professional && date && time && (
          <div className="grid gap-5">
            <div className="bg-white grid gap-4 rounded-xl border p-4 shadow-xs sm:p-6">
              <div className="grid gap-2">
                <Label htmlFor="dni"><IdCard className="size-4" />DNI / Documento *</Label>
                <div className="relative">
                  <Input id="dni" inputMode="numeric" placeholder="Ej: 35123456" value={form.dni} onChange={(e) => { setForm({ ...form, dni: e.target.value }); setKnown(null); }} onBlur={onDniBlur} />
                  {checkingDni && <Loader2 className="text-muted-foreground absolute top-2.5 right-3 size-4 animate-spin" />}
                </div>
                {known && (
                  <div className="text-primary bg-accent flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
                    <CheckCircle2 className="size-4" /> ¡Hola de nuevo, {known.first_name}! Vamos a vincular este turno a tu ficha.
                  </div>
                )}
              </div>
              {!known && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nombre *"><Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></Field>
                  <Field label="Apellido *"><Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></Field>
                  <Field label="Fecha de nacimiento"><Input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} /></Field>
                  <Field label="Email (opcional)"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                  <Field label="Cobertura">
                    <Select value={form.insurance_id} onValueChange={(v) => setForm({ ...form, insurance_id: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="particular">Particular</SelectItem>
                        {data.insurances.filter((i) => i.active).map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="N° de afiliado"><Input disabled={form.insurance_id === "particular"} value={form.member_number} onChange={(e) => setForm({ ...form, member_number: e.target.value })} /></Field>
                  <div className="sm:col-span-2">
                    <Field label="Alergias, contraindicaciones u observaciones"><Textarea placeholder="Opcional" value={form.allergies} onChange={(e) => setForm({ ...form, allergies: e.target.value })} /></Field>
                  </div>
                </div>
              )}
              <Field label="Teléfono / WhatsApp *">
                <div className="relative">
                  <Phone className="text-muted-foreground absolute top-2.5 left-3 size-4" />
                  <Input className="pl-9" inputMode="tel" placeholder="Ej: 351 555 1234" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
              </Field>
            </div>

            <div className="bg-white rounded-xl border p-4 shadow-xs sm:p-6">
              <div className="mb-3 font-semibold">Resumen del turno</div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Tratamiento</dt><dd className="font-medium">{service.name}</dd>
                <dt className="text-muted-foreground">Profesional</dt><dd>{proName(professional)}</dd>
                <dt className="text-muted-foreground">Fecha</dt><dd>{formatDateLong(date)}</dd>
                <dt className="text-muted-foreground">Horario</dt><dd>{time} hs · {service.duration_min} min</dd>
                <dt className="text-muted-foreground">Valor orientativo</dt><dd>{money(service.price)}</dd>
                <dt className="text-muted-foreground">Dirección</dt><dd>{s.address}</dd>
              </dl>
            </div>

            <div className="flex items-center justify-between">
              <BackButton onClick={() => setStep(2)} inline />
              <Button size="lg" disabled={!formValid || submitting} onClick={submit}>
                {submitting ? <Loader2 className="animate-spin" /> : <Check />} Confirmar turno
              </Button>
            </div>
          </div>
        )}

        {step === 4 && result && service && professional && date && time && (
          <div className="mx-auto max-w-md pt-10 text-center">
            <div className="bg-emerald-100 text-emerald-600 mx-auto grid size-16 place-items-center rounded-full">
              <CalendarCheck2 className="size-8" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold">¡Turno reservado{patientLabel ? `, ${patientLabel}` : ""}!</h1>
            <p className="text-muted-foreground mt-1 text-sm">{result.existing ? "Lo vinculamos a tu ficha existente." : "Creamos tu ficha de paciente."} Te esperamos.</p>
            <div className="bg-white mt-6 rounded-2xl border p-5 text-left shadow-sm">
              <div className="text-muted-foreground text-xs uppercase tracking-wide">Código de reserva</div>
              <div className="font-mono text-2xl font-semibold tracking-wider" data-testid="booking-code">{result.code}</div>
              <div className="my-4 border-t border-dashed" />
              <div className="grid gap-1 text-sm">
                <div className="font-medium">{service.name}</div>
                <div className="text-muted-foreground">{proName(professional)}</div>
                <div>{formatDateLong(date)} · {time} hs</div>
                <div className="text-muted-foreground">{s.address}</div>
              </div>
            </div>
            <Button asChild variant="whatsapp" size="lg" className="mt-6 w-full">
              <a
                target="_blank"
                rel="noreferrer"
                href={waLink(s.whatsapp, `Hola ${s.name}! Quiero confirmar mi turno ${result.code}: ${service.name} con ${proName(professional)} el ${formatDateLong(date)} a las ${time} hs. DNI ${form.dni}.`)}
              >
                <MessageCircle /> Confirmar turno por WhatsApp
              </a>
            </Button>
            <Button variant="ghost" className="mt-2 w-full" onClick={restart}>Reservar otro turno</Button>
          </div>
        )}
      </main>

      <footer className="text-muted-foreground border-t py-6 text-center text-xs">
        {s.name} — {s.tagline} · {s.address}
      </footer>
    </div>
  );
}

function Stepper({ step, onJump }: { step: number; onJump: (i: number) => void }) {
  return (
    <ol className="mt-6 grid grid-cols-4 gap-2">
      {STEPS.map((label, i) => (
        <li key={label}>
          <button onClick={() => onJump(i)} className={cn("w-full text-left", i < step ? "cursor-pointer" : "cursor-default")}>
            <div className={cn("h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
            <div className={cn("mt-1.5 truncate text-xs", i === step ? "text-foreground font-medium" : "text-muted-foreground")}>
              <span className="hidden sm:inline">{i + 1}. </span>{label}
            </div>
          </button>
        </li>
      ))}
    </ol>
  );
}

function OptionCard({ icon, title, subtitle, onClick, active }: { icon: React.ReactNode; title: string; subtitle?: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn("group bg-white flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md", active && "border-primary/50")}
    >
      <div className="bg-accent text-primary grid size-10 shrink-0 place-items-center rounded-lg">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="font-medium">{title}</div>
        {subtitle && <div className="text-muted-foreground line-clamp-2 text-sm">{subtitle}</div>}
      </div>
      <ArrowRight className="text-muted-foreground group-hover:text-primary mt-1 size-4 transition" />
    </button>
  );
}

function BackButton({ onClick, inline }: { onClick: () => void; inline?: boolean }) {
  return (
    <Button variant="ghost" onClick={onClick} className={cn(!inline && "mt-4")}>
      <ArrowLeft /> Volver
    </Button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
