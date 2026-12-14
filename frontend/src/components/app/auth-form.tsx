import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Logo } from "./logo";
import { actions } from "@/lib/store";
import { post, setToken } from "@/lib/api";

interface Auth { access_token: string; user: { username: string; full_name: string | null; email: string } }

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try {
      const body = signup ? { ...f, full_name: f["full_name"] || null } : f;
      const { access_token, user } = await post<Auth>(`/auth/${signup ? "register" : "login"}`, body);
      setToken(access_token);
      actions.signIn({ name: user.full_name || user.username, email: user.email });
      void navigate({ to: "/cases" });
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6">
      <Link to="/"><Logo /></Link>
      <h1 className="font-display text-3xl font-semibold">{signup ? "Create account" : "Log in"}</h1>
      <form onSubmit={submit} className="space-y-3">
        {signup && <Input name="full_name" placeholder="Full name" maxLength={120} />}
        {signup && <Input name="email" type="email" placeholder="Email" required />}
        <Input name="username" placeholder={signup ? "Username (letters, numbers, _)" : "Username or email"} required {...(signup ? { minLength: 3, maxLength: 50, pattern: "[A-Za-z0-9_]+" } : {})} />
        <Input name="password" type="password" placeholder="Password" required {...(signup ? { minLength: 8 } : {})} />
        <Button type="submit" className="w-full" disabled={busy}>{signup ? "Sign up" : "Log in"}</Button>
      </form>
      <Link to={signup ? "/login" : "/signup"} className="text-sm text-primary">{signup ? "Already have an account? Log in" : "Create an account"}</Link>
    </div>
  );
}
