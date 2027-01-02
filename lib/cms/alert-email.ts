import { sendTransactionalEmail, type EmailTransportOptions } from "../email.ts";
import { getAppBaseUrl } from "../notifications/config.ts";
export async function sendDigest(
  to: string,
  batch: string,
  linesToSend: string[],
  transport?: EmailTransportOptions,
) {
  const url = getAppBaseUrl() + "/cms/avvisi";
  const title = "Veredoc · " + linesToSend.length + " avvisi editoriali";
  const lines = linesToSend.slice(0, 20).join("\n") + (linesToSend.length > 20 ? "\nAltri avvisi nel CMS." : "");
  const result = await sendTransactionalEmail(
    {
      to,
      subject: title,
      textContent: lines + "\n" + url,
      htmlContent:
        "<p>" +
        lines.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "<br>") +
        '</p><a href="' +
        url +
        '">Apri gli avvisi nel CMS</a>',
      tags: ["cms-alerts"],
      idempotencyKey: batch,
    },
    transport,
  );
  const state = result.ok
    ? "sent"
    : result.kind === "ambiguous"
      ? "unknown"
      : result.kind === "rejected"
        ? "failed"
        : "retry";
  return state;
}
