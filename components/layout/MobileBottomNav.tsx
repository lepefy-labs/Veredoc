import Link from "next/link";
import { appNavigation } from "@/components/layout/app-navigation";

const icon = {
  "/dashboard": "M3 10 12 3l9 7v11h-7v-7h-4v7H3z",
  "/pratiche/mie": "M8 5H5v16h14V5h-3M8 3h8v4H8zM8.5 14l2.5 2.5 5-5",
  "/dashboard/documenti": "M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3zM3 10h18",
  "/account": "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
};

export default function MobileBottomNav({ pathname, praticheAvailable }: { pathname: string; praticheAvailable: boolean }) {
  return (
    <div className="app-bottom-bar fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),0.65rem)] pt-2 backdrop-blur sm:hidden">
      <nav aria-label="Navigazione app" className={`mx-auto grid max-w-md gap-1 ${praticheAvailable ? "grid-cols-4" : "grid-cols-3"}`}>
        {appNavigation(pathname, praticheAvailable).map(({ href, label, current }) => (
          <Link key={href} href={href} aria-label={label} aria-current={current ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-center text-[11px] leading-tight font-semibold focus-visible:outline-2 focus-visible:outline-brand ${current ? "bg-brand-soft text-brand" : "text-muted hover:bg-page hover:text-ink"}`}>
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon[href]}/></svg>
            {label === "Le mie attività" ? "Attività" : label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
