import { resetConnection } from "@/lib/db";

/** Every test gets a brand-new in-memory Postgres (PGlite) with fresh demo data. */
export async function freshDB() {
  process.env.DATA_DIR = "memory";
  delete process.env.DATABASE_URL;
  process.env.ADMIN_PASSWORD = "admin-test-pass";
  await resetConnection();
}
