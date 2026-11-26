import fs from "fs";
import path from "path";
import { ingestWorkbook } from "../src/lib/excelIngest";
import { getProjectByProfileKey, updateProjectMeta } from "../src/lib/projects";
import { writeJson, PATHS } from "../src/lib/storage";

async function main() {
  const filePath = path.resolve(__dirname, "../../DATAS DAHS DIARIO.xlsx");
  const stream = fs.createReadStream(filePath);
  const summary = await ingestWorkbook(stream);
  const now = new Date().toISOString();
  for (const r of summary.results) {
    const project = await getProjectByProfileKey(r.key);
    if (!project) {
      console.log("NO PROJECT FOR", r.key);
      continue;
    }
    await writeJson(PATHS.projectData(project.id), r.records);
    await updateProjectMeta(project.id, {
      lastUploadAt: now,
      lastFileName: "DATAS DAHS DIARIO.xlsx",
      rowCount: r.records.length,
    });
    console.log("OK", r.key, "->", project.id, r.records.length, "filas");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
