const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const source = path.join(root, "src", "generated", "prisma-client");
const target = path.join(root, "dist", "generated", "prisma-client");

if (!fs.existsSync(source)) {
  console.error("Prisma client not found at", source);
  console.error("Run `npm run prisma:generate` first.");
  process.exit(1);
}

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(source, target, { recursive: true });
console.log("Prisma client copied to", target);
