import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl">Product not found</h1>
      <p className="mt-2 text-ink-400">It may have been removed or is not available online.</p>
      <Link href="/products" className="mt-6 inline-block underline">Browse all products</Link>
    </div>
  );
}
