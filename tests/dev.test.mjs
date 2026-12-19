import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("root development command starts both apps and stops the API watcher on frontend failure", t => {
  const root = mkdtempSync(join(tmpdir(), "karigari launcher "));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  for (const dir of ["scripts", "backend", "frontend/node_modules/vite/bin"]) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  copyFileSync(new URL("../scripts/dev.mjs", import.meta.url), join(root, "scripts/dev.mjs"));
  writeFileSync(join(root, "backend/server.js"), `
    require("node:fs").writeFileSync("started", String(process.pid));
    setTimeout(() => process.exit(1), 10000);
  `);
  writeFileSync(join(root, "frontend/node_modules/vite/bin/vite.js"), `
    const fs = require("node:fs");
    const poll = setInterval(() => {
      if (fs.existsSync("../backend/started")) process.exit(23);
    }, 30);
    setTimeout(() => process.exit(2), 7000);
  `);
  const result = spawnSync(process.execPath, ["scripts/dev.mjs"], {
    cwd: root, timeout: 15000, windowsHide: true, encoding: "utf8",
  });
  assert.ifError(result.error);
  assert.equal(result.status, 23, result.stderr);
  const pid = Number(readFileSync(join(root, "backend/started"), "utf8"));
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
});
