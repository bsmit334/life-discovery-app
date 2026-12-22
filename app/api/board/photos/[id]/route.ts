import { deletePhoto, updatePhoto } from "@/lib/boardPhotos";
import { api, body } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
export const PATCH = api<Ctx>(async (u, req, ctx) => updatePhoto(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, _req, ctx) => deletePhoto(u.id, (await ctx.params).id));
