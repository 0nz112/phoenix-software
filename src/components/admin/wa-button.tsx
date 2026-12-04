import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/whatsapp";

export function WaButton({ phone, text, label = "واتساب" }: { phone: string | null | undefined; text?: string; label?: string }) {
  const href = waLink(phone, text);
  if (!href) return null;
  return (
    <Button asChild size="sm" variant="outline" className="border-success/40 text-success hover:bg-success/10">
      <a href={href} target="_blank" rel="noopener noreferrer"><MessageCircle /> {label}</a>
    </Button>
  );
}
