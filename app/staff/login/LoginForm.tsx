"use client";
import { useActionState, useState } from "react";
import { signIn } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { Dict } from "@/lib/i18n/dict";

export function LoginForm({ t, next, initialError }: { t: Dict; next: string; initialError?: string }) {
  const [state, action, pending] = useActionState(signIn, {} as { error?: string; email?: string });
  // Controlled so the email stays filled in after a wrong password (React resets uncontrolled fields)
  const [email, setEmail] = useState("");
  const error = state.error === "login" ? t.loginError : state.error === "not_staff" ? t.notStaff : initialError;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <Label htmlFor="email">{t.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="password">{t.password}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button className="w-full" disabled={pending}>{pending ? "…" : t.signIn}</Button>
    </form>
  );
}
