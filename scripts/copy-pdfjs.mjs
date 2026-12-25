// Puts the PDF reader's helper files where the browser can load them. Runs before dev and build.
import fs from "node:fs";

const from = new URL("../node_modules/pdfjs-dist/", import.meta.url);
const to = new URL("../public/pdfjs/", import.meta.url);
fs.rmSync(to, { recursive: true, force: true });
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) fs.cpSync(new URL(folder, from), new URL(folder, to), { recursive: true });
