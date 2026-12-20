import { api } from "@/lib/session";
import { exportMyData } from "@/lib/services";

export const GET = api(async (u) =>
  new Response(JSON.stringify(await exportMyData(u.id), null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="my-data.json"' },
  }),
);
