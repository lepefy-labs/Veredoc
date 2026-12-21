"use client";

import { Suspense, useEffect, useState, FormEvent } from "react";
import { signIn, useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { TEXTS } from "@/lib/config/texts";
import { safeCallbackPath } from "@/lib/security/redirect";

function LoginContent() {
  const searchParams = useSearchParams();
  const justRegistered = searchParams.get("registered") === "1";
  const passwordChanged = searchParams.get("passwordChanged") === "1";
  const { status } = useSession();
  const callbackUrl = searchParams.get("callbackUrl");
  const registrationCallback = safeCallbackPath(callbackUrl, "");
  const registerHref = registrationCallback ? `/register?callbackUrl=${encodeURIComponent(registrationCallback)}` : "/register";

  // Sessione già valida (verificata dal server): niente form di accesso.
  useEffect(() => {
    if (status === "authenticated") {
      window.location.replace(safeCallbackPath(callbackUrl, "/dashboard", window.location.origin));
    }
  }, [status, callbackUrl]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError(result.code === "rate_limited"
        ? "Troppi tentativi di accesso. Attendi qualche minuto e riprova."
        : "Email o password non corretti.");
      return;
    }

    window.location.replace(safeCallbackPath(callbackUrl, "/dashboard", window.location.origin));
  }

  return (
    <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-sm">
        <h1 className="mb-4 text-center text-2xl font-bold text-ink">
          Accedi{registrationCallback.split("?")[0] === "/pratiche/preparazione-dsu-isee" ? " per la pratica ISEE" :
            registrationCallback.split("?")[0] === "/analyze" ? " per l’analisi del documento" :
            registrationCallback.split("?")[0] === "/pratiche/cambio-residenza" ? " per il cambio di residenza" : ""}
        </h1>
        <p className="text-sm text-center text-muted mb-6">
          {TEXTS.auth.noAccount}{" "}
          <Link href={registerHref} className="text-brand font-medium hover:underline">{TEXTS.auth.signUp}</Link>
        </p>

        {justRegistered && (
          <div className="mb-4 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3" role="status">
            <p className="text-sm font-medium text-[#166534]">
              Registrazione ricevuta! Accedi con le credenziali appena scelte e conferma l&apos;indirizzo dall&apos;email che ti abbiamo inviato.
            </p>
          </div>
        )}

        {passwordChanged && (
          <div className="mb-4 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3" role="status">
            <p className="text-sm font-medium text-[#166534]">
              Password aggiornata. Per sicurezza abbiamo chiuso le sessioni aperte: accedi di nuovo con la nuova password.
            </p>
          </div>
        )}

        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-ink mb-1">{TEXTS.auth.emailLabel}</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full rounded-lg border border-muted px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="block text-sm font-medium text-ink">{TEXTS.auth.passwordLabel}</label>
                <Link href="/forgot-password" className="text-sm text-brand hover:underline">{TEXTS.auth.forgotPassword}</Link>
              </div>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-muted px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <Button type="submit" loading={loading} size="lg" className="w-full">
              {TEXTS.auth.loginButton}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center px-4">
          <p className="text-sm text-muted">Caricamento...</p>
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
