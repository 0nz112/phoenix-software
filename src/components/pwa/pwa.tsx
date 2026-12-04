"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/* A tiny store so the install event captured at boot is available to any button later. */
let deferred: BIPEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function isIos() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/** Registers the service worker (production only) and captures the install prompt. Mounted once in the root layout. */
export function PwaRegister() {
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); deferred = e as BIPEvent; emit(); };
    const onInstalled = () => { deferred = null; localStorage.setItem("phx-installed", "1"); emit(); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  return null;
}

type Mode = "none" | "android" | "ios";
function useInstallMode(): Mode {
  return useSyncExternalStore(
    subscribe,
    () => (isStandalone() ? "none" : deferred ? "android" : isIos() ? "ios" : "none"),
    () => "none",
  );
}

async function runPrompt() {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice.catch(() => null);
  deferred = null; emit();
}

function IosGuide({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="تثبيت PHOENIX على الآيفون" description="ثلاث خطوات من متصفح Safari:">
        <ol className="grid gap-3 text-sm">
          <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-muted"><Share className="size-4" /></span>اضغط زر المشاركة أسفل الشاشة.</li>
          <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-muted"><SquarePlus className="size-4" /></span>اختر «إضافة إلى الشاشة الرئيسية».</li>
          <li className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-muted font-bold">✓</span>اضغط «إضافة» وسيظهر شعار Phoenix بين تطبيقاتك.</li>
        </ol>
      </DialogContent>
    </Dialog>
  );
}

/** Small button (e.g. in the footer). Renders nothing when installing isn't possible or already installed. */
export function InstallButton({ className }: { className?: string }) {
  const mode = useInstallMode();
  const [guide, setGuide] = useState(false);
  if (mode === "none") return null;
  return (
    <>
      <Button variant="outline" size="sm" className={className} onClick={() => (mode === "android" ? runPrompt() : setGuide(true))}><Download /> تثبيت التطبيق</Button>
      <IosGuide open={guide} onOpenChange={setGuide} />
    </>
  );
}

/** Dismissible banner for signed-in areas. Hidden for 30 days after dismissal. */
export function InstallBanner() {
  const mode = useInstallMode();
  const [hidden, setHidden] = useState(true);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const until = Number(localStorage.getItem("phx-install-dismissed") ?? 0);
    const t = setTimeout(() => setHidden(Date.now() < until), 1500);
    return () => clearTimeout(t);
  }, []);
  if (mode === "none" || hidden) return null;
  const dismiss = () => { localStorage.setItem("phx-install-dismissed", String(Date.now() + 30 * 864e5)); setHidden(true); };
  return (
    <div role="region" aria-label="تثبيت التطبيق" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-card/95 p-3 shadow-lg backdrop-blur animate-rise motion-reduce:animate-none">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
      <img src="/brand/icon-192.png" alt="" width={40} height={40} className="size-10 rounded-[var(--radius-sm)]" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">ثبّت PHOENIX على جهازك</p>
        <p className="text-xs text-muted-foreground">وصول أسرع من الشاشة الرئيسية بملء الشاشة.</p>
      </div>
      <Button size="sm" variant="fire" onClick={() => (mode === "android" ? runPrompt() : setGuide(true))}>تثبيت</Button>
      <Button size="icon-sm" variant="ghost" onClick={dismiss} aria-label="إخفاء"><X /></Button>
      <IosGuide open={guide} onOpenChange={setGuide} />
    </div>
  );
}
