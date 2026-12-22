"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, X } from "lucide-react";
import type { Dict } from "@/lib/i18n/dict";

const EVERY = 20_000;
const KEY = "order-sound";
interface Latest { number: string; created_at: string }

let audio: AudioContext | null = null;
/** Browsers only allow sound after a tap on the page, so this is called from one. */
function unlock() {
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
}
function ring() {
  if (!audio || audio.state !== "running") return;
  [880, 1175, 880, 1175].forEach((hz, i) => {
    const at = audio!.currentTime + i * 0.25;
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.4, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    osc.connect(gain).connect(audio!.destination);
    osc.start(at);
    osc.stop(at + 0.24);
  });
}

/** Checks for new web orders while a staff page is open: message, sound and a computer notification. */
export function OrderAlert({ t, initial }: { t: Dict; initial: Latest | null }) {
  const router = useRouter();
  const seen = useRef(initial?.created_at ?? "");
  const on = useRef(false);
  const [sound, setSound] = useState(false);
  const [order, setOrder] = useState<Latest | null>(null);

  const turn = (v: boolean) => {
    on.current = v;
    setSound(v);
  };

  useEffect(() => {
    if (localStorage.getItem(KEY) !== "1") return;
    turn(true);
    // After a reload the sound works again from the first tap anywhere
    document.addEventListener("pointerdown", unlock, { once: true });
    return () => document.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    const check = async () => {
      let latest: Latest | null = null;
      try {
        const res = await fetch("/staff/orders/latest", { cache: "no-store", redirect: "error" });
        if (res.ok) latest = (await res.json()).latest;
      } catch { /* offline or signed out: try again next time */ }
      if (!latest || latest.created_at <= seen.current) return;
      seen.current = latest.created_at;
      setOrder(latest);
      router.refresh();
      if (!on.current) return;
      ring();
      try {
        if (Notification.permission === "granted") new Notification(t.newWebOrder, { body: latest.number, tag: latest.number });
      } catch { /* phones don't allow this kind of notification */ }
    };
    const timer = setInterval(check, EVERY);
    const back = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [router, t.newWebOrder]);

  const toggle = () => {
    const v = !sound;
    localStorage.setItem(KEY, v ? "1" : "0");
    turn(v);
    if (!v) return;
    unlock();
    setTimeout(ring, 100);
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
  };

  return (
    <>
      <button type="button" onClick={toggle} aria-pressed={sound} title={sound ? t.orderSoundOn : t.orderSoundOff}
        className={`inline-flex h-10 items-center gap-2 rounded-md px-2 text-xs ${sound ? "text-gold" : "text-ink-400"} hover:bg-neutral-100`}>
        {sound ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        <span className="hidden sm:inline">{sound ? t.orderSoundOn : t.orderSoundOff}</span>
        <span className="sr-only sm:hidden">{sound ? t.orderSoundOn : t.orderSoundOff}</span>
      </button>
      {order && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 flex items-center gap-4 rounded-lg bg-gold-800 p-4 text-white shadow-lg sm:left-auto sm:w-96">
          <Bell className="h-6 w-6 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">{t.newWebOrder}</p>
            <Link href="/staff/orders" onClick={() => setOrder(null)} className="text-sm underline underline-offset-4">{order.number} · {t.viewOrder}</Link>
          </div>
          <button type="button" onClick={() => setOrder(null)} aria-label={t.close} className="flex h-10 w-10 items-center justify-center"><X className="h-5 w-5" /></button>
        </div>
      )}
    </>
  );
}
