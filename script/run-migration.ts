import { Pool } from "pg";
import * as fs from "fs";
import * as path from "path";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("ERROR: DATABASE_URL environment variable is not set.");
  process.exit(1);
}

const migrationFile = process.argv[2];
if (!migrationFile) {
  console.error("Usage: tsx script/run-migration.ts <migration-file>");
  console.error("Example: tsx script/run-migration.ts migrations/0005_drop_gatherings_tables.sql");
  process.exit(1);
}

const migrationPath = path.resolve(migrationFile);
if (!fs.existsSync(migrationPath)) {
  console.error(`ERROR: Migration file not found: ${migrationPath}`);
  process.exit(1);
}

const sql = fs.readFileSync(migrationPath, "utf8")
  .split("--> statement-breakpoint")
  .map(s => s.trim())
  .filter(s => s.length > 0);

const pool = new Pool({ connectionString: DATABASE_URL });

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log(`Running migration: ${migrationFile}`);
    for (const statement of sql) {
      console.log(`  Executing: ${statement.substring(0, 80)}...`);
      await client.query(statement);
      console.log("  Done.");
    }
    console.log("Migration completed successfully.");
  } catch (err) {
    console.error("Migration failed:", err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
