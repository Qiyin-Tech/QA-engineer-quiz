import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const artifacts = resolve(root, ".artifacts");
const packageRoot = resolve(artifacts, "mango-lantern-qa-takehome");
const archive = resolve(artifacts, "mango-lantern-qa-takehome.tar.gz");
const temporaryRoot = await mkdtemp(join(tmpdir(), "mango-lantern-candidate-"));
const temporaryPackageRoot = resolve(temporaryRoot, "mango-lantern-qa-takehome");

const excluded = new Set([
  ".artifacts",
  ".codegraph",
  ".git",
  ".vinext",
  ".wrangler",
  "interviewer",
  "node_modules",
]);

await rm(packageRoot, { recursive: true, force: true });
await mkdir(packageRoot, { recursive: true });
await cp(root, temporaryPackageRoot, {
  recursive: true,
  filter(source) {
    const relative = source.slice(root.length).replace(/^[/\\]/, "");
    if (!relative) return true;
    const segments = relative.split(/[/\\]/);
    const firstSegment = segments[0];
    if (excluded.has(firstSegment)) return false;
    if (
      segments.some((segment) =>
        [
          "node_modules",
          "dist",
          ".next",
          ".vite",
          ".tmp",
          ".DS_Store",
        ].includes(segment),
      )
    ) {
      return false;
    }
    const normalized = relative.replaceAll("\\", "/");
    if (
      normalized === "apps/backend/prisma/dev.db" ||
      normalized === "apps/backend/prisma/dev.db-journal"
    ) {
      return false;
    }
    return true;
  },
});
await cp(temporaryPackageRoot, packageRoot, { recursive: true });

const tar = spawnSync(
  "tar",
  ["-czf", archive, "-C", temporaryRoot, "mango-lantern-qa-takehome"],
  { stdio: "inherit" },
);
if (tar.status !== 0) {
  throw new Error("Failed to create candidate archive");
}

await rm(temporaryRoot, { recursive: true, force: true });
console.log(`Candidate package created: ${archive}`);
