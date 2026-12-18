// Generate a deployment-specific list. Exclude private routes and their bundles.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { portfolioWorker } from "./portfolio-worker.mjs";

const files = readdirSync("dist", { recursive: true })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) =>
    /^(?:assets\/(?:index|suit|model|meshWorker|raster)-[^/]+\.(?:css|js)|assets\/(?:inferenceWorker-[^/]+\.js|wllama-[^/]+\.wasm)|orbit\/.+\.(?:webp|glb)|work\/.+\.(?:webp|mesh|svg)|fonts\/.+\.woff2?|audio\/orbit\/[a-z-]+\.wav|music\/blue-hour\.mp3|documents\/.+\.pdf|icons\/.+\.(?:png|svg)|favicon\.ico|site\.webmanifest)$/.test(
      file,
    ),
  )
  .sort();
const hash = createHash("sha256").update(portfolioWorker.toString());
for (const name of ["index.html", ...files]) hash.update(name).update(readFileSync("dist/" + name));
const revision = hash.digest("hex").slice(0, 16);
const paths = files.map((file) => "/" + file);
writeFileSync(
  "dist/sw.js",
  `(${portfolioWorker.toString()})(self, ${JSON.stringify(revision)}, ${JSON.stringify(paths)});\n`,
);
