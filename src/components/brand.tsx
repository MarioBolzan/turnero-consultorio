"use client";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  const { data } = useStore();
  const s = data.settings;
  if (s.logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={s.logo_url} alt={s.name} className={cn("size-9 rounded-lg object-cover", className)} />;
  }
  return (
    <div className={cn("bg-primary text-primary-foreground grid size-9 place-items-center rounded-xl font-semibold shadow-sm", className)}>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="8" opacity=".35" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    </div>
  );
}

export function Brand({ subtitle, className }: { subtitle?: string; className?: string }) {
  const { data } = useStore();
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <BrandMark />
      <div className="leading-tight">
        <div className="font-semibold tracking-tight">{data.settings.name}</div>
        <div className="text-muted-foreground text-xs">{subtitle ?? data.settings.tagline}</div>
      </div>
    </div>
  );
}
