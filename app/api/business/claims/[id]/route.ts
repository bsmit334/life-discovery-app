import { api, body } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { withdrawClaim } from "@/lib/business";
import { checkClaimEmail, checkWebsite, sendClaimEmail } from "@/lib/claimProof";

type Ctx = { params: Promise<{ id: string }> };

/** Prove a waiting claim: look for the code on the website, or send and check a work email code. */
export const POST = api<Ctx>(async (u, req, { params }) => {
  const { id } = await params;
  const b = await body<{ action?: string; code?: string }>(req);
  if (b.action === "website") return checkWebsite(u.id, id);
  if (b.action === "send-email") return sendClaimEmail(u.id, id);
  if (b.action === "check-email") return checkClaimEmail(u.id, id, String(b.code ?? ""));
  throw new AppError(400, "Unknown action.");
});

/** Cancel a waiting claim, or stop being the official account. */
export const DELETE = api<Ctx>(async (u, _req, { params }) => withdrawClaim(u.id, (await params).id));
