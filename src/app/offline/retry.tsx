"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RetryButton() {
  return <Button variant="fire" className="mt-6" onClick={() => location.reload()}><RefreshCw /> إعادة المحاولة</Button>;
}
