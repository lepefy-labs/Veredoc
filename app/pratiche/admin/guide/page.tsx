import { auth } from "@/lib/auth";
import { isPracticeReviewer } from "@/lib/pratiche/admin";
import { praticheEnabled, praticheSchemaReady } from "@/lib/pratiche/service";
import { notFound } from "next/navigation";
import EditorialDesk from "@/components/pratiche/EditorialDesk";

export const metadata = { title: "Redazione guide", robots: { index: false, follow: false } };
export default async function Page() {
  const user = (await auth())?.user;
  if (!user?.id || !isPracticeReviewer(user.id) || !praticheEnabled() || !(await praticheSchemaReady()))
    notFound();
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <EditorialDesk />
    </main>
  );
}
