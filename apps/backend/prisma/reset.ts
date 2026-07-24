import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const databasePath = resolve(import.meta.dirname, "dev.db");
const ifMissing = process.argv.includes("--if-missing");

if (ifMissing && existsSync(databasePath)) {
  process.exit(0);
}

const database = new DatabaseSync(databasePath);
database.exec(`
  DROP TABLE IF EXISTS production_tasks;

  CREATE TABLE production_tasks (
    id TEXT PRIMARY KEY NOT NULL,
    taskNo TEXT NOT NULL UNIQUE,
    songName TEXT NOT NULL,
    priority INTEGER NOT NULL,
    status TEXT NOT NULL,
    assigneeId TEXT,
    assigneeName TEXT,
    dueDate DATETIME NOT NULL,
    lyrics TEXT NOT NULL DEFAULT '',
    audioUrl TEXT NOT NULL DEFAULT '',
    reviewReason TEXT,
    reworkRound INTEGER NOT NULL DEFAULT 0,
    updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX production_tasks_status_idx
    ON production_tasks(status);
  CREATE INDEX production_tasks_assigneeId_idx
    ON production_tasks(assigneeId);
`);
database.close();
console.log(`SQLite schema initialized at ${databasePath}`);
