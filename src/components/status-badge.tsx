import { cn } from "@/lib/utils";
import { PAYMENT, STATUS } from "@/lib/format";
import type { AppointmentStatus, PaymentStatus } from "@/lib/types";

export function StatusBadge({ status, className }: { status: AppointmentStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", s.className, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

export function PaymentBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const s = PAYMENT[status];
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", s.className, className)}>{s.label}</span>;
}
