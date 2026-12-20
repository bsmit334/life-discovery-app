export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** True when a query failed because a table doesn't exist yet (a migration hasn't been run online). */
export const missingTable = (e: unknown) =>
  /does not exist|undefined_table|42P01/i.test(String((e as { message?: string })?.message ?? "") + String((e as { code?: string })?.code ?? ""));

/** The thrown error when a feature's tables haven't been created yet. */
export const notSwitchedOn = () => new AppError(503, "This part of the app isn't switched on yet. It needs a quick database update.");
