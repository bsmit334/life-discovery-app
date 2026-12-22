import { api } from "@/lib/session";
import { skillOptions } from "@/lib/skills";
import { skillTagsOn } from "@/lib/skillVideos";

/** The list for the "what does this video show" picker. */
export const GET = api(async () => {
  const on = await skillTagsOn();
  return { on, skills: on ? skillOptions() : [] };
});
