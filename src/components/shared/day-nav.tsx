"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, relativeDayLabel, todayISO } from "@/lib/time";

export function DayNav({ date, onChange, step = 1 }: { date: string; onChange: (d: string) => void; step?: number }) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" onClick={() => onChange(addDays(date, -step))} aria-label="Anterior"><ChevronLeft /></Button>
      <Input type="date" className="w-40" value={date} onChange={(e) => e.target.value && onChange(e.target.value)} />
      <Button variant="outline" size="icon" onClick={() => onChange(addDays(date, step))} aria-label="Siguiente"><ChevronRight /></Button>
      {date !== todayISO() && <Button variant="ghost" size="sm" onClick={() => onChange(todayISO())}>Hoy</Button>}
      <span className="text-muted-foreground ml-2 hidden text-sm md:inline">{relativeDayLabel(date)}</span>
    </div>
  );
}
