import { JobStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { processMapVersionJob } from "@/services/kml-pipeline";

const POLL_INTERVAL_MS = 4000;
let running = true;

async function pollOnce() {
  const nextJob = await prisma.processingJob.findFirst({
    where: { status: JobStatus.QUEUED },
    orderBy: { createdAt: "asc" },
  });

  if (!nextJob) return false;

  console.log(`[GIS Worker] Processing job ${nextJob.id} for version ${nextJob.versionId}`);
  const result = await processMapVersionJob(nextJob.id);
  console.log(`[GIS Worker] Job ${nextJob.id} finished with status ${result.status}`);
  return true;
}

async function main() {
  console.log("[GIS Worker] Started Landslide Map GIS background worker.");

  process.on("SIGINT", () => {
    running = false;
  });
  process.on("SIGTERM", () => {
    running = false;
  });

  while (running) {
    try {
      const processed = await pollOnce();
      if (!processed) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
    } catch (err) {
      console.error("[GIS Worker] Error in poll cycle:", err);
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
  }

  await prisma.$disconnect();
  console.log("[GIS Worker] Shutdown cleanly.");
}

main();
