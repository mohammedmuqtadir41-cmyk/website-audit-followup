// Loads backend/.env whatever folder Node is started from, including UTF-16 files
// (Windows PowerShell's ">" writes those, and dotenv cannot read them).
const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

function loadEnv(file = path.join(__dirname, "../../.env"), target = process.env) {
  if (!fs.existsSync(file)) return;
  const buffer = fs.readFileSync(file);
  const utf16 = buffer[0] === 0xff && buffer[1] === 0xfe;
  const parsed = dotenv.parse(buffer.toString(utf16 ? "utf16le" : "utf8").replace(/^\uFEFF/, ""));
  for (const [key, value] of Object.entries(parsed)) {
    if (!target[key]) target[key] = value; // a non-empty shell variable still wins
  }
}

module.exports = loadEnv;
