import fs from "fs";
import path from "path";
import { ingestWorkbook } from "../src/lib/excelIngest";

async function main() {
  const filePath = path.resolve(__dirname, "../../DATAS DAHS DIARIO.xlsx");
  const stream = fs.createReadStream(filePath);
  const summary = await ingestWorkbook(stream);

  console.log("Hojas vistas:", summary.sheetsSeen.join(", "));
  console.log("Hojas ignoradas:", summary.sheetsIgnored.join(", "));
  console.log();

  for (const r of summary.results) {
    const total = r.records.length;
    const finalizados = r.records.filter((x) => x.completado).length;
    const conFecha = r.records.filter((x) => x.fecha).length;
    const sample = r.records[0];
    console.log(
      `${r.key.padEnd(14)} ${r.displayName.padEnd(16)} total=${total}  completado=${finalizados}  conFecha=${conFecha}`
    );
    if (sample) {
      console.log("   ejemplo:", JSON.stringify(sample));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
