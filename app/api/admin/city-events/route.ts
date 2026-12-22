import { api, body } from "@/lib/session";
import { adminEvents, adminRemoveEventPhoto, adminResolveEventReport, adminSaveSource, adminSetEventStatus } from "@/lib/cityEvents";
import { refreshSources } from "@/lib/feeds";
import { AppError } from "@/lib/errors";

export const POST = api(async (u, req) => {
  const b = await body<Record<string, any>>(req);
  if (b.action === "status") await adminSetEventStatus(u.id, String(b.eventId), b.status === "hidden" ? "hidden" : "published");
  else if (b.action === "photo") await adminRemoveEventPhoto(u.id, String(b.eventId));
  else if (b.action === "report") await adminResolveEventReport(u.id, String(b.reportId), !!b.hide);
  else if (b.action === "source") await adminSaveSource(u.id, b);
  else if (b.action === "refresh") {
    await adminEvents(u.id); // admins only
    return { results: await refreshSources(b.sourceId ? String(b.sourceId) : undefined), ...(await adminEvents(u.id)) };
  } else throw new AppError(400, "Unknown action.");
  return adminEvents(u.id);
});
