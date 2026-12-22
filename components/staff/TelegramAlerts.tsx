"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Notice } from "@/components/ui/card";
import { findAlertGroups, setAlertGroup } from "@/lib/actions/alerts";

type Group = { id: string; title: string };

/** Connects the Telegram group that is told about new web orders. */
export function TelegramAlerts({ hasBot, current }: { hasBot: boolean; current: Group | null }) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const find = () => start(async () => {
    const r = await findAlertGroups();
    setGroups(r.ok ? r.groups : null);
    setMsg(r.ok ? (r.groups.length ? null : { ok: false, text: "No group found. Add the bot to your group, send /start in the group, then try again." }) : { ok: false, text: r.error });
  });
  const use = (g: Group | null) => start(async () => {
    const r = await setAlertGroup(g);
    if (r.ok) setGroups(null);
    setMsg(r.ok ? { ok: true, text: g ? `Connected. A test message was sent to ${g.title}.` : "Telegram alerts are off." } : { ok: false, text: r.error ?? "Failed" });
  });

  return (
    <Card>
      <CardHeader title="Telegram alerts for web orders" description="A message in your staff group for every new web order. It shows the order number and items. Customer details stay in Web Orders." />
      <div className="space-y-4 p-5 text-sm">
        {!hasBot ? (
          <Notice tone="warn">
            Not set up yet. In Telegram, open @BotFather, send /newbot and copy the token it gives you. Then add it in Vercel → Project → Settings → Environment Variables as TELEGRAM_BOT_TOKEN and redeploy. Never share the token in a chat.
          </Notice>
        ) : (
          <>
            <p>{current ? <>Alerts go to <strong>{current.title}</strong>.</> : "Add your bot to the staff group, send /start in the group, then press Find my group."}</p>
            {groups && groups.length > 0 && (
              <ul className="space-y-2">
                {groups.map((g) => <li key={g.id} className="flex items-center justify-between gap-3 rounded-md border border-neutral-200 p-3">{g.title}<Button type="button" size="sm" disabled={pending} onClick={() => use(g)}>Use this group</Button></li>)}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={find}>{pending ? "Please wait…" : "Find my group"}</Button>
              {current && <Button type="button" variant="outline" disabled={pending} onClick={() => use(current)}>Send a test</Button>}
              {current && <Button type="button" variant="ghost" disabled={pending} onClick={() => use(null)}>Turn off</Button>}
            </div>
          </>
        )}
        {msg && <Notice tone={msg.ok ? "success" : "error"}>{msg.text}</Notice>}
      </div>
    </Card>
  );
}
