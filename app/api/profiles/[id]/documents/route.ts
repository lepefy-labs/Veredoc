import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { readNextDocumentPage } from "@/lib/dashboard/documents";
import { reviewFilter } from "@/lib/dashboard/summary";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Non autenticato." }, { status: 401 });
  }
  const cursor = request.nextUrl.searchParams.get("cursor");
  if (!cursor || cursor.length > 200) {
    return Response.json({ error: "Pagina documenti non valida." }, { status: 400 });
  }
  const { id } = await params;
  const raw = request.nextUrl.searchParams.get("filtro");
  const filter = reviewFilter(raw);
  if (raw !== null && !filter) return Response.json({ error: "Filtro non valido." }, { status: 400 });
  const page = await readNextDocumentPage(session.user.id, id, cursor, filter);
  return Response.json(page, { headers: { "Cache-Control": "private, no-store" } });
}
