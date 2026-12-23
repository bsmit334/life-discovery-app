import { connect, connection, disconnect, renewLink, setInclude } from "@/lib/calendar";
import { api, body } from "@/lib/session";

export const GET = api((u) => connection(u.id));

/** Connect, choose what's included, or swap the address for a new one. */
export const POST = api(async (u, req) => {
  const b = await body<{ include?: unknown; renew?: unknown }>(req);
  if (b.renew === true) return renewLink(u.id);
  if (b.include) return setInclude(u.id, b.include);
  return connect(u.id);
});

export const DELETE = api((u) => disconnect(u.id));
