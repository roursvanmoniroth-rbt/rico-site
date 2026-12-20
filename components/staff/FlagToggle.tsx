"use client";
import { useOptimistic, useTransition } from "react";
import { toggleFlag } from "@/lib/actions/products";

export function FlagToggle({ id, flag, value, label }: { id: string; flag: "is_new_arrival" | "is_featured" | "is_best_seller"; value: boolean; label: string }) {
  const [pending, start] = useTransition();
  const [v, setV] = useOptimistic(value);
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => {
        setV(!v);
        await toggleFlag(id, flag, !v);
      })}
      className={`rounded-full px-3 py-1 text-xs font-medium ${v ? "bg-ink text-white" : "border border-neutral-300 text-ink-400"}`}
      aria-pressed={v}
    >
      {label}
    </button>
  );
}
