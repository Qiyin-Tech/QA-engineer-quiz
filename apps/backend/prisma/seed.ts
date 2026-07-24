import { PrismaClient } from "@prisma/client";
import seedTasks from "../src/tasks/seed-tasks";

const prisma = new PrismaClient();
const ifEmpty = process.argv.includes("--if-empty");

async function main() {
  if (ifEmpty && (await prisma.productionTask.count()) > 0) return;
  await prisma.productionTask.deleteMany();
  await prisma.productionTask.createMany({ data: seedTasks });
  console.log(`Seeded ${seedTasks.length} production tasks.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
