import fs from "fs";
import path from "path";
import { uploadPresigned } from "@vercel/blob/client";

async function main() {
  const filePath = path.resolve(__dirname, "../../DATAS DAHS DIARIO.xlsx");
  const stat = fs.statSync(filePath);
  const buffer = fs.readFileSync(filePath);
  const cookie = process.argv[2];
  if (!cookie) {
    console.error("Usage: tsx test-prod-master-upload.ts '<session-cookie-value>'");
    process.exit(1);
  }

  console.log("Uploading", filePath, stat.size, "bytes");
  const pathname = `uploads/master/${Date.now()}-DATAS-DAHS-DIARIO.xlsx`;

  const result = await uploadPresigned(pathname, buffer, {
    access: "private",
    handleUploadUrl: "https://dashboard-guias-beta.vercel.app/api/upload-master",
    headers: { cookie: `session=${cookie}` },
    onUploadProgress: ({ percentage }) => {
      process.stdout.write(`\rProgress: ${percentage.toFixed(1)}%   `);
    },
  });
  console.log("\nDone:", result.pathname, result.url);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
