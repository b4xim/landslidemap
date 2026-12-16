import { prisma } from "../src/lib/prisma";
import { runBulkFolderImport } from "../src/services/folder-importer";

async function main() {
  const force = process.argv.includes("--force");
  console.log("Running Landslide Map bulk KML folder import...");
  const report = await runBulkFolderImport({ forceDuplicateHash: force });
  console.log(JSON.stringify(report, null, 2));
  await prisma.$disconnect();
  if (report.errorCount > 0) {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error("Bulk import failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});
