import { Activity, Brain, HeartPulse, Leaf, Smile, Sparkles, Stethoscope, Zap, type LucideProps } from "lucide-react";

const ICONS = { sparkles: Sparkles, brain: Brain, zap: Zap, activity: Activity, stethoscope: Stethoscope, heart: HeartPulse, leaf: Leaf, smile: Smile };
export const SPECIALTY_ICON_OPTIONS = Object.keys(ICONS) as (keyof typeof ICONS)[];

export function SpecialtyIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? Stethoscope;
  return <Icon {...props} />;
}
