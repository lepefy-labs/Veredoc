"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { appNavigation } from "@/components/layout/app-navigation";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import VeredocLogo from "@/components/ui/VeredocLogo";

const linkClass = "inline-flex min-h-11 items-center rounded-xl px-1 text-xs min-[375px]:px-2 min-[375px]:text-sm font-semibold focus-visible:outline-2 focus-visible:outline-brand";

export default function Navbar({ praticheAvailable = false }: { praticheAvailable?: boolean }) {
  const { data: session } = useSession();
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Principale" className="sticky top-0 z-50 flex items-center justify-between gap-2 border-b border-line bg-white/95 px-2 py-2 backdrop-blur min-[375px]:px-4 sm:px-6 lg:px-[max(1.5rem,calc((100vw-69rem)/2))]">
        <Link aria-label="Veredoc" href={session ? "/dashboard" : "/"} className="inline-flex min-h-11 shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-brand">
          <VeredocLogo variant="full" size="sm" className="max-[375px]:gap-1" />
        </Link>
        {session && praticheAvailable && <Link href="/guide" className={`${linkClass} text-brand sm:hidden`}>Guide</Link>}
        {session ? (
          <div className="hidden items-center gap-1 sm:flex lg:gap-3">
            {appNavigation(pathname, praticheAvailable).map(({ href, label, current }) => (
              <Link key={href} href={href} aria-current={current ? "page" : undefined}
                className={`${linkClass} ${current ? "bg-brand-soft text-brand" : "text-ink hover:text-brand"}`}>
                {label}
              </Link>
            ))}
            <button type="button" onClick={() => signOut({ callbackUrl: "/" })} className={`${linkClass} cursor-pointer text-muted hover:text-ink`}>Esci</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-x-0 sm:gap-x-3">
            {praticheAvailable && <Link href="/guide" className={`${linkClass} text-brand hover:underline`}>Guide</Link>}
            {pathname !== "/login" && pathname !== "/register" && <>
              {praticheAvailable && <Link href="/analisi" className="hidden min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand md:inline-flex">Bollette e buste paga</Link>}
              <Link href="/login" className={`${linkClass} text-ink hover:text-brand`}>Accedi</Link>
              <Link href="/register" className={`${linkClass} bg-brand-soft text-brand-dark sm:px-4 hover:underline focus-visible:outline-offset-2`}>Registrati</Link>
            </>}
          </div>
        )}
      </nav>
      {session && <MobileBottomNav pathname={pathname} praticheAvailable={praticheAvailable} />}
    </>
  );
}
