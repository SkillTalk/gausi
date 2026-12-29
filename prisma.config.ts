import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Load .env.local first (Next.js convention), then fall back to .env
// dotenv does not override already-set env vars, so ordering matters.
config({ path: ".env.local" });
config({ path: ".env" });

function migrationDatabaseUrl(): string {
  const explicit =
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DIRECT_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (explicit) return explicit;

  const pooled = process.env.DATABASE_URL ?? "";
  if (!pooled) return "";

  try {
    const url = new URL(pooled);
    if (url.hostname.includes("-pooler.")) {
      url.hostname = url.hostname.replace("-pooler.", ".");
    }
    return url.toString();
  } catch {
    return pooled.replace("-pooler.", ".");
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prisma Migrate needs a session-level advisory lock. Neon pooler
    // connections can leave that lock held and fail Vercel builds with P1002.
    url: migrationDatabaseUrl(),
  },
});
