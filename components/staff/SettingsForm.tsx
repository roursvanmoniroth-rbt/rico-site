"use client";
import { useRef, useState, useTransition } from "react";
import { Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Notice } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { saveSettings } from "@/lib/actions/settings";
import { imageUrl } from "@/lib/format";
import { uploadProductImage } from "@/lib/image-client";
import type { PublicSettings } from "@/lib/types";

export function SettingsForm({ initial }: { initial: PublicSettings }) {
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof PublicSettings, v: string | boolean) => setS((x) => ({ ...x, [k]: v }));
  const khqr = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const uploadKhqr = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      set("khqr_path", (await uploadProductImage(file, "payment")).storage_path);
      setMsg({ ok: true, text: "KHQR picture added. Press Save settings to use it." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setUploading(false);
      if (khqr.current) khqr.current.value = "";
    }
  };
  const toggle = (k: "order_web" | "order_telegram" | "pay_cod" | "pay_bank", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-ink" checked={s[k]} onChange={(e) => set(k, e.target.checked)} /> {label}
    </label>
  );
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
        <CardHeader title="Ordering" description="When both are on, the customer chooses." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {toggle("order_web", "Customers can order on the website")}
          {toggle("order_telegram", "Customers can order on Telegram")}
        </div>
      </Card>
      <Card>
        <CardHeader title="Payment for web orders" description="Customers are asked to pay only after your team confirms the order. The website does not collect or check payments." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {toggle("pay_cod", "Cash on delivery / at the shop")}
          {toggle("pay_bank", "Bank transfer / KHQR")}
          {!s.pay_cod && !s.pay_bank && <div className="sm:col-span-2"><Notice tone="warn">Choose at least one payment method, or customers can’t order on the website.</Notice></div>}
          <Field label="Bank details" hint="Bank, account name and account number. Shown to customers who choose bank transfer.">
            <Textarea value={s.bank_details} onChange={(e) => set("bank_details", e.target.value)} />
          </Field>
          <Field label="KHQR picture">
            {s.khqr_path && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl(s.khqr_path)!} alt="KHQR" className="mb-2 h-40 w-40 border border-neutral-200 object-contain" />
            )}
            <input ref={khqr} type="file" accept="image/*" className="hidden" onChange={(e) => uploadKhqr(e.target.files?.[0])} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={uploading} onClick={() => khqr.current?.click()}><Upload className="h-4 w-4" /> {uploading ? "Uploading…" : s.khqr_path ? "Replace" : "Upload"}</Button>
              {s.khqr_path && <Button type="button" variant="ghost" onClick={() => set("khqr_path", "")}><Trash2 className="h-4 w-4" /> Remove</Button>}
            </div>
          </Field>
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
