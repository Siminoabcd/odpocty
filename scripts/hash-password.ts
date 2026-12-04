// Prints a value for ADMIN_PASSWORD_HASH.  Usage: npm run hash-password -- "your long password"
import { randomBytes, scryptSync } from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('Usage: npm run hash-password -- "a password of at least 12 characters"');
  process.exit(1);
}

// Same parameters as src/lib/password.ts. Hex + ":" only, because "$" gets expanded in .env files.
const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
console.log(`ADMIN_PASSWORD_HASH=${salt.toString("hex")}:${hash.toString("hex")}`);
