"use client";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useBag } from "@/lib/bag";

export function BagLink({ label }: { label: string }) {
  const count = useBag().reduce((n, i) => n + i.quantity, 0);
  return (
    <Link href="/bag" className="relative flex h-11 w-11 items-center justify-center hover:text-gold" aria-label={`${label} (${count})`}>
      <ShoppingBag className="h-6 w-6" strokeWidth={1.5} />
      {count > 0 && <span className="absolute right-0 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-medium text-white">{count}</span>}
    </Link>
  );
}
