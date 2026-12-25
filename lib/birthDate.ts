// Shared by the sign-up form and the server's check. Keep it free of server imports.

/** The earliest birth year anyone can pick or send. */
export const FIRST_BIRTH_YEAR = 1900;

/** Days in a month (1 to 12). With no year yet, February has 29. */
export const daysIn = (month: number, year = 2000) => (month ? new Date(Date.UTC(year, month, 0)).getUTCDate() : 31);
