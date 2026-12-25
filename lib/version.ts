/** Which version of Lively this server runs. Empty on your own computer. */
export const APP_VERSION = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
