"use client";

import { FormEvent, useState } from "react";
import { Archive, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function authenticate(signUp = false) {
    setLoading(true);
    setNotice("");

    const supabase = createClient();
    const result = signUp
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        })
      : await supabase.auth.signInWithPassword({ email, password });

    setLoading(false);

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    if (signUp && !result.data.session) {
      setNotice("Check your email to confirm your account.");
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#060817] px-5 text-slate-100">
      <form
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void authenticate();
        }}
        className="w-full max-w-md rounded-xl border border-white/10 bg-white/[0.045] p-7 shadow-2xl shadow-violet-950/30"
      >
        <div className="mb-6 flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-200">
            <Archive size={27} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">DocuVault</h1>
            <p className="text-sm text-slate-400">Sign in to your private library</p>
          </div>
        </div>

        <label className="block text-sm text-slate-300">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/30 px-4 outline-none focus:border-violet-300/70"
          />
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Password
          <input
            type="password"
            required
            minLength={6}
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 h-12 w-full rounded-lg border border-white/10 bg-black/30 px-4 outline-none focus:border-violet-300/70"
          />
        </label>

        {notice ? <p className="mt-4 text-sm text-amber-200">{notice}</p> : null}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-violet-500 font-semibold hover:bg-violet-400 disabled:opacity-60"
        >
          {loading ? <Loader2 className="animate-spin" size={18} /> : <Lock size={18} />}
          Sign in
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => authenticate(true)}
          className="mt-3 h-11 w-full rounded-lg border border-white/10 text-sm text-slate-300 hover:bg-white/[0.06] disabled:opacity-60"
        >
          Create account
        </button>
      </form>
    </main>
  );
}
