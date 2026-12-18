
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve("src");
const EXTENSIONS = [".tsx", ".ts", ".jsx", ".js"];

const SKIP_DIRS = new Set([
  "node_modules",
  "locales",
  "assets",
]);

const TEXT_PATTERN =
  />([^<>{}\n]+)</g;

function walk(directory) {
  const results = [];

  for (const entry of fs.readdirSync(directory, {
    withFileTypes: true,
  })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        results.push(...walk(fullPath));
      }
    } else if (EXTENSIONS.includes(path.extname(entry.name))) {
      results.push(fullPath);
    }
  }

  return results;
}

const files = walk(ROOT);
let total = 0;

console.log("\nPHASALSETU LOCALIZATION AUDIT\n");

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const matches = [];

  for (const match of source.matchAll(TEXT_PATTERN)) {
    const value = match[1].trim();

    if (
      value.length > 2 &&
      /[a-zA-Z]{2,}/.test(value) &&
      !/^[0-9\s.,:%/-]+$/.test(value)
    ) {
      matches.push(value);
    }
  }

  if (matches.length > 0) {
    console.log(`\n${path.relative(ROOT, file)}`);

    for (const value of [...new Set(matches)]) {
      console.log(`  - ${value}`);
      total++;
    }
  }
}

console.log(`\nAudit complete. Found ${total} possible hardcoded text entries.`);
console.log("This is an initial scan; it may miss placeholders and dynamic strings.\n");
