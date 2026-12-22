// "Stop these emails" links. They work without logging in: the link carries a signature only our
// server can make, so nobody can switch off someone else's emails by changing the id.
import crypto from "node:crypto";
import { appUrl } from "./email";

const secret = () => process.env.CRON_SECRET || process.env.DATABASE_URL || "local";
const sign = (userId: string) => crypto.createHmac("sha256", secret()).update(`unsubscribe|${userId}`).digest("base64url");

const query = (userId: string) => `?u=${encodeURIComponent(userId)}&s=${sign(userId)}`;
export const unsubscribePage = (userId: string) => appUrl(`/unsubscribe${query(userId)}`);
export const unsubscribeApi = (userId: string) => appUrl(`/api/unsubscribe${query(userId)}`);

export function validUnsubscribe(userId: string, signature: string): boolean {
  const want = Buffer.from(sign(userId));
  const got = Buffer.from(signature);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}
