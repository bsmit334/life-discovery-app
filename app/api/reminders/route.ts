import { api, body } from "@/lib/session";
import { getReminderSettings, saveReminderSettings, type ReminderSettings } from "@/lib/notifications";

export const GET = api((u) => getReminderSettings(u.id));
export const POST = api(async (u, req) => saveReminderSettings(u.id, await body<Partial<ReminderSettings>>(req)));
