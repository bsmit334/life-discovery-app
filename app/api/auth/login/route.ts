import { api, body } from "@/lib/session";
import { accountsHere, addAccount, answer } from "@/lib/deviceAccounts";
import { login } from "@/lib/services";
import { clearLimit, clientIp, limit } from "@/lib/rateLimit";

export const POST = api(async (_u, req) => {
  const b = await body<{ email: string; password: string }>(req);
  const ip = clientIp(req);
  const email = String(b.email || "").trim();
  // Per person and place, per place, and per account from anywhere.
  await limit("login", `${email}|${ip}`, 10, 15);
  await limit("login-ip", ip, 60, 15);
  await limit("login-email", email, 100, 60);
  const { token, user } = await login(String(b.email || ""), String(b.password || ""));
  await clearLimit("login", `${email}|${ip}`);
  // Already signed in to another account: that one stays on this device to switch back to.
  const was = await accountsHere();
  return answer(req, was, await addAccount(was, { token, user }), user.role === "admin" ? "/admin" : "/home");
}, { public: true });
