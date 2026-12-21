import { api, body } from "@/lib/session";
import { submitSurvey, surveyStatus, type SurveyInput } from "@/lib/survey";

export const GET = api(async (user) => await surveyStatus(user.id));
export const POST = api(async (user, req) => await submitSurvey(user.id, await body<SurveyInput>(req)));
