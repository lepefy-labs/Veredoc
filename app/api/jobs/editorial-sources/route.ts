import { monitorSources } from "@/lib/cms/monitor/worker";
import { isJobRequestAuthorized } from "@/lib/security/access";

export const maxDuration = 60;
export async function POST(request: Request) {
  if (!isJobRequestAuthorized(request.headers.get("authorization")))
    return Response.json({ error: "Non autorizzato." }, { status: 401 });
  if (process.env.CMS_MONITOR_ENABLED === "false") return Response.json({ skipped: true });
  try {
    return Response.json(await monitorSources());
  } catch {
    return Response.json({ error: "Controllo non disponibile." }, { status: 503 });
  }
}
