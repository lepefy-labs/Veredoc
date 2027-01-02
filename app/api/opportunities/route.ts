import { isBenefit } from "@/lib/opportunities/benefits";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { smallJson, apiError } from "@/lib/pratiche/api";
import { todayInRome } from "@/lib/pratiche/checklist-schedule";
import { choices, parseAnswers, parsePolicy, isTopic, parseResults } from "@/lib/opportunities/engine";
import { canManage, currentPolicy } from "@/lib/opportunities/server";

const reply = (status: number) => new Response(null, { status });
export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId || request.headers.get("x-checklist-account") !== userId) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415);
  try {
    const body = await smallJson(request);
    const { action, revision, profileId, topic, value } = body;
    if (revision !== null && (typeof revision !== "string" || !revision || revision.length > 64))
      return reply(400);
    const next = randomUUID();
    if (action === "policy") {
      if (!canManage(userId)) return reply(403);
      const rules = parsePolicy(body.rules);
      if (!rules) return reply(400);
      const data = { rules, revision: next };
      if (revision === null) await prisma.opportunityPolicy.create({ data: { id: "current", ...data } });
      else if (!(await prisma.opportunityPolicy.updateMany({ where: { id: "current", revision }, data })).count)
        return reply(409);
      return reply(204);
    }
    if (typeof profileId !== "string" || !profileId || profileId.length > 100) return reply(400);
    const profile = await prisma.analysisProfile.findFirst({
      where: { userId, id: profileId },
      select: { checkup: true },
    });
    if (!profile) return reply(404);
    const row = profile.checkup;
    if ((row?.revision ?? null) !== revision) return reply(409);
    const results = parseResults(row?.results);
    if (action === "save" || action === "follow") {
      const current = parseAnswers(row?.answers) ?? [];
      if (action === "follow" && (!isBenefit(topic) || !(await currentPolicy()).rules[topic])) return reply(400);
      const answers = parseAnswers(action === "follow" ? [...current, topic] : body.answers);
      if (!answers) return reply(400);
      if (!row) {
        await prisma.profileCheckup.create({ data: { profileId, answers, results: {}, revision: next } });
        return reply(204);
      }
      const removed = Object.keys(results).filter((key) => isTopic(key) && !answers.includes(key));
      if (removed.length && body.discard !== true) return reply(400);
      for (const key of removed) if (isTopic(key)) delete results[key];
      const update = await prisma.profileCheckup.updateMany({
        where: { profileId, revision: row.revision },
        data: { answers, results, revision: next },
      });
      return reply(update.count ? 204 : 409);
    }
    if (!row) return reply(400);
    const where = { profileId, revision: row.revision };
    if (action === "reset") return reply((await prisma.profileCheckup.deleteMany({ where })).count ? 204 : 409);
    const answers = parseAnswers(row.answers);
    if (action !== "outcome" || !isTopic(topic) || !answers?.includes(topic)) return reply(400);
    if (value === null) delete results[topic];
    else {
      const outcome = choices(topic).find((option) => option === value);
      if (!outcome || (topic === "caf" && results.caf?.value === "integration" && outcome === "ready"))
        return reply(400);
      if (!(await currentPolicy()).rules[topic]) return reply(409);
      results[topic] = { value: outcome, day: todayInRome() };
      if (outcome === "changed" && !answers.includes("switched")) answers.push("switched");
    }
    return reply(
      (await prisma.profileCheckup.updateMany({ where, data: { answers, results, revision: next } })).count
        ? 204
        : 409,
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2003"].includes(error.code))
      return reply(409);
    return apiError(error);
  }
}
