import { auth } from "@/lib/auth";
import { canEdit } from "@/lib/cms/modules";
import { notFound } from "next/navigation";
import Link from "next/link";
import ApprovalDesk from "@/components/cms/guide/ApprovalDesk";

export const metadata = { title: "Revisione delle bozze | Veredoc", robots: { index: false, follow: false } };
export default async function Page() {
  if (!canEdit((await auth())?.user?.id ?? "", "guide")) notFound();
  return (
    <main className="mx-auto max-w-5xl w-full px-4 py-8">
      <Link href="/cms/guide" className="text-sm font-bold text-brand">
        ← Redazione guide
      </Link>
      <h1 className="mt-5 text-3xl font-bold">Revisione delle bozze</h1>
      <p className="my-3 text-muted">
        Qui trovi le guide già online con una bozza salvata. Confronta le modifiche, verifica le fonti e
        seleziona fino a 30 guide per volta. Le prime pubblicazioni si gestiscono nell’editor.
      </p>
      <ApprovalDesk />
    </main>
  );
}
