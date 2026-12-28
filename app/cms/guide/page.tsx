import { auth } from "@/lib/auth";
import { canEdit } from "@/lib/cms/modules";
import { notFound } from "next/navigation";
import EditorialDesk from "@/components/cms/guide/EditorialDesk";

export const metadata = { title: "Redazione guide", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ slug?: string }> }) {
  const user = (await auth())?.user;
  if (!user?.id || !canEdit(user.id, "guide")) notFound();
  const { slug } = await searchParams;
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <EditorialDesk key={slug} initialSlug={typeof slug === "string" ? slug : undefined} />
    </main>
  );
}
