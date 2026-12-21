"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { TEXTS } from "@/lib/config/texts";
import { safeCallbackPath } from "@/lib/security/redirect";

function RegisterContent() {
  const callbackPath = safeCallbackPath(useSearchParams().get("callbackUrl"), "");
  const loginHref = callbackPath ? `/login?callbackUrl=${encodeURIComponent(callbackPath)}` : "/login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [consenso, setConsenso] = useState(false);
  const [consensoError, setConsensoError] = useState(false);
  const { status } = useSession();

  useEffect(() => {
    if (status === "authenticated") window.location.replace(callbackPath || "/dashboard");
  }, [status, callbackPath]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!consenso) {
      setConsensoError(true);
      return;
    }
    setConsensoError(false);
    setError(null);
    setLoading(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, acceptTerms: consenso }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json() as { error: string };
      setError(data.error ?? "Errore durante la registrazione.");
      return;
    }

    const query = new URLSearchParams({ registered: "1" });
    if (callbackPath) query.set("callbackUrl", callbackPath);
    window.location.replace(`/login?${query}`);
  }

  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-sm">
        <h1 className="mb-4 text-center text-2xl font-bold text-ink">
          Registrati{callbackPath.split("?")[0] === "/pratiche/preparazione-dsu-isee" ? " per la pratica ISEE" :
            callbackPath.split("?")[0] === "/analyze" ? " per l’analisi del documento" :
            callbackPath.split("?")[0] === "/pratiche/cambio-residenza" ? " per il cambio di residenza" : ""}
        </h1>
        <p className="text-sm text-center text-muted mb-6">
          {TEXTS.auth.hasAccount}{" "}
          <Link href={loginHref} className="text-brand font-medium hover:underline">{TEXTS.auth.signIn}</Link>
        </p>

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="register-email" className="block text-sm font-medium text-ink mb-1">{TEXTS.auth.emailLabel}</label>
              <input
                id="register-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full rounded-lg border border-muted px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            <div>
              <label htmlFor="register-password" className="block text-sm font-medium text-ink mb-1">{TEXTS.auth.passwordLabel}</label>
              <input
                id="register-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                aria-describedby="password-hint"
                className="w-full rounded-lg border border-muted px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
              <p id="password-hint" className="text-xs text-muted mt-1">Minimo 8 caratteri.</p>
            </div>
            <div className="space-y-1">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consenso}
                  onChange={(e) => {
                    setConsenso(e.target.checked);
                    if (e.target.checked) setConsensoError(false);
                  }}
                  className="mt-0.5 accent-brand"
                />
                <span className="text-sm text-ink">
                  Ho letto e accetto la{" "}
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline"
                  >
                    Privacy Policy
                  </Link>{" "}
                  e i{" "}
                  <Link
                    href="/termini"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand hover:underline"
                  >
                    Termini e Condizioni
                  </Link>
                </span>
              </label>
              {consensoError && (
                <p className="text-sm text-danger">
                  Devi accettare Privacy Policy e Termini per registrarti.
                </p>
              )}
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" loading={loading} size="lg" className="w-full">
              {TEXTS.auth.registerButton}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center px-4 text-muted">Caricamento...</main>}>
      <RegisterContent />
    </Suspense>
  );
}
