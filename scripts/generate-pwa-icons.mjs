import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const app = path.resolve(import.meta.dirname, "../apps/app");
const require = createRequire(path.join(app, "package.json"));
const sharp = require("sharp");
const outDir = path.join(app, "public", "icons");
const artwork = await readFile(path.join(app, "src", "app", "icon.svg"));
const background = "#123b2e";

await mkdir(outDir, { recursive: true });

for (const size of [192, 512]) {
  await sharp(artwork, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(path.join(outDir, "icon-" + size + ".png"));
}

await sharp(artwork, { density: 384 })
  .resize(288, 288)
  .flatten({ background })
  .extend({ top: 112, bottom: 112, left: 112, right: 112, background })
  .png()
  .toFile(path.join(outDir, "icon-maskable.png"));

await sharp(artwork, { density: 384 })
  .resize(164, 164)
  .flatten({ background })
  .extend({ top: 8, bottom: 8, left: 8, right: 8, background })
  .png()
  .toFile(path.join(outDir, "apple-touch-icon.png"));

// Modern browsers accept PNG data in a standard ICO directory entry.
const favicon = await sharp(artwork).resize(32, 32).png().toBuffer();
const directory = Buffer.alloc(22);
directory.writeUInt16LE(1, 2); // ICO file type
directory.writeUInt16LE(1, 4); // Image count
directory[6] = 32;
directory[7] = 32;
directory.writeUInt16LE(1, 10); // Color planes
directory.writeUInt16LE(32, 12); // Bits per pixel
directory.writeUInt32LE(favicon.length, 14);
directory.writeUInt32LE(directory.length, 18);
await writeFile(
  path.join(app, "src", "app", "favicon.ico"),
  Buffer.concat([directory, favicon]),
);
