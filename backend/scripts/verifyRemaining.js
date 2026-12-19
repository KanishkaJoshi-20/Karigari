// Run from the repository with npm run verify:remaining --prefix backend.
// No installs, audit fixes, tracked-file changes, remote databases or deployments.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
const results = [];
const env = { ...process.env, KARIGARI_TEST_HTTP_TRANSPORT: "tcp", NODE_ENV: "test", APP_ENV: "test",
  ORDER_EMAIL_MODE: "off", PAYMENTS_MODE: "test", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "",
  RESEND_API_KEY: "", MONGO_URI: "mongodb://127.0.0.1:27017/karigari_test" };
const run = (folder, args, capture = false) => spawnSync(process.execPath, args, {
  cwd: join(root, folder), env, stdio: capture ? "pipe" : "inherit", encoding: "utf8",
  timeout: 180000, maxBuffer: 16 * 1024 * 1024, windowsHide: true,
});
if (!env.npm_execpath) throw new Error("Use npm run verify:remaining --prefix backend");
function check(label, args) {
  console.log("\nRunning " + label);
  const result = run("backend", args);
  results.push([label, result.status === 0 ? "PASS" : "FAILED or blocked"]);
}
function audit(folder) {
  const label = (folder === "." ? "root" : folder) + " dependency audit";
  console.log("\nRunning " + label);
  const result = run(folder, [env.npm_execpath, "--prefix", join(root, folder), "audit", "--include=dev", "--json", "--fetch-retries=1"], true);
  let report;
  try { report = JSON.parse(result.stdout); } catch { /* Incomplete registry response */ }
  const counts = report?.metadata?.vulnerabilities;
  if (!counts || !Number.isInteger(counts.total) || report.error || result.error || result.status === null) {
    results.push([label, "BLOCKED - no valid audit result"]);
    return;
  }
  const packages = Object.keys(report.vulnerabilities ?? {});
  console.log(counts);
  if (packages.length) console.log("Affected packages", packages.join(", "));
  results.push([label, counts.total ? counts.total + " findings" : result.status === 0 ? "PASS" : "FAILED"]);
}

check("Standalone HTTP over TCP", ["--test", "--test-name-pattern=^standalone production server", "tests/phase3.test.js"]);
const recovery = process.argv.includes("--restore-drill");
check(recovery ? "Disposable MongoDB replica set and restore" : "Disposable MongoDB replica set",
  ["scripts/testCheckoutIntegration.js", ...(recovery ? ["--restore-drill"] : [])]);
audit(".");
audit("frontend");
audit("backend");
console.log("\nKarigari development verification");
for (const [name, outcome] of results) console.log(name + " — " + outcome);
if (results.some(([, outcome]) => outcome !== "PASS")) process.exitCode = 1;
