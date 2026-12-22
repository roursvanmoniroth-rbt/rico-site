"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { setOrderStatus } from "@/lib/actions/orders";
import type { OrderStatus } from "@/lib/types";

const NEXT: Record<OrderStatus, { to: OrderStatus; label: string }[]> = {
  new: [{ to: "confirmed", label: "Confirm" }, { to: "cancelled", label: "Cancel order" }],
  confirmed: [{ to: "completed", label: "Mark completed" }, { to: "cancelled", label: "Cancel order" }],
  completed: [{ to: "confirmed", label: "Reopen" }],
  cancelled: [{ to: "new", label: "Reopen" }],
};

export function OrderStatusButtons({ id, status }: { id: string; status: OrderStatus }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <span className="text-sm text-red-700">{error}</span>}
      {NEXT[status].map((n, i) => (
        <Button key={n.to} size="sm" variant={i === 0 && !["completed", "cancelled"].includes(status) ? "default" : "outline"} disabled={pending}
          onClick={() => start(async () => { const r = await setOrderStatus(id, n.to); setError(r.ok ? null : r.error ?? "Failed"); })}>{n.label}</Button>
      ))}
    </div>
  );
}
