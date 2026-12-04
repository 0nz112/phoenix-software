import { Badge } from "@/components/ui/badge";
import { labelOf, type Labeled } from "@/lib/labels";

export function StatusBadge({ map, value }: { map: Labeled; value: string | null | undefined }) {
  const l = labelOf(map, value);
  return <Badge variant={l.tone}>{l.label}</Badge>;
}
