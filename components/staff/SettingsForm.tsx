"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Notice } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { saveSettings } from "@/lib/actions/settings";
import type { PublicSettings } from "@/lib/types";

export function SettingsForm({ initial }: { initial: PublicSettings }) {
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof PublicSettings, v: string | boolean) => setS((x) => ({ ...x, [k]: v }));
  return (
    <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveSettings(s as unknown as Record<string, string | boolean>); setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error ?? "Failed" }); }); }} className="space-y-6">
      <Card>
        <CardHeader title="Website" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Brand name"><Input value={s.brand_name} onChange={(e) => set("brand_name", e.target.value)} /></Field>
          <Field label="Currency symbol"><Input value={s.currency_symbol} onChange={(e) => set("currency_symbol", e.target.value)} className="w-24" /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={s.show_prices} onChange={(e) => set("show_prices", e.target.checked)} />
            Show prices on the public website (when off, customers see “Price on request” and shared links omit prices)
          </label>
        </div>
      </Card>
      <Card>
        <CardHeader title="Contact details" description="Shown on the website and in shared product messages. Leave a field empty to hide it." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Telegram username" hint="e.g. @yourshop — powers the “Chat on Telegram” button"><Input value={s.telegram_username} onChange={(e) => set("telegram_username", e.target.value)} /></Field>
          <Field label="Messenger / Facebook page username" hint="the part after m.me/"><Input value={s.messenger_username} onChange={(e) => set("messenger_username", e.target.value)} /></Field>
          <Field label="Phone"><Input value={s.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} /></Field>
          <Field label="Email"><Input value={s.contact_email} onChange={(e) => set("contact_email", e.target.value)} /></Field>
          <Field label="Facebook page URL"><Input value={s.facebook_url} onChange={(e) => set("facebook_url", e.target.value)} /></Field>
          <Field label="Opening hours"><Input value={s.store_hours} onChange={(e) => set("store_hours", e.target.value)} /></Field>
          <Field label="Address (English)"><Textarea value={s.contact_address_en} onChange={(e) => set("contact_address_en", e.target.value)} /></Field>
          <Field label="Address (Khmer)"><Textarea lang="km" value={s.contact_address_km} onChange={(e) => set("contact_address_km", e.target.value)} /></Field>
        </div>
      </Card>
      {msg && <Notice tone={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
      <Button size="lg" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button>
    </form>
  );
}
