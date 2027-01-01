"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FamilyProfile } from "@/lib/pratiche/checklist-state";

export default function FamilySwitch({
  profiles,
  profileId,
  path = "/dashboard",
}: {
  profiles: FamilyProfile[];
  profileId?: string;
  path?: string;
}) {
  const router = useRouter();
  return (
    <div className="mt-3 flex items-center gap-3 text-brand-dark">
      <select
        aria-label="Filtra per profilo"
        value={profileId ?? ""}
        onChange={(event) =>
          router.push(path + (event.target.value ? "?profilo=" + encodeURIComponent(event.target.value) : ""))
        }
        className="min-h-12 min-w-0 flex-1 truncate rounded-xl border border-line bg-white px-3 font-semibold sm:max-w-xs"
      >
        <option value="">Tutti i profili</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      <Link
        href="/dashboard/famiglia"
        className="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
      >
        Famiglia →
      </Link>
    </div>
  );
}
