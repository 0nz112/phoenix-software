import {
  Boxes, Calculator, CalendarCheck, Cloud, Contact, Globe, QrCode, ScanBarcode, Sparkles, Store, Users, UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  Boxes, Calculator, CalendarCheck, Cloud, Contact, Globe, QrCode, ScanBarcode, Sparkles, Store, Users, UtensilsCrossed,
};

export function ServiceIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && MAP[name]) || Sparkles;
  return <Icon className={className} aria-hidden />;
}
