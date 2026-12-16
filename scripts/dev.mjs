import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Keep each app in its own directory so Vite and dotenv use the right settings.
const windows = process.platform === "win32";
const children = new Set();
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) continue;
    // Node's watch process has a child of its own. Stop only our process trees.
    if (windows) {
      const result = spawnSync("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], {
        windowsHide: true, stdio: "ignore",
      });
      if (result.status !== 0) child.kill();
    } else {
      try { process.kill(-child.pid, "SIGTERM"); }
      catch (error) { if (error.code !== "ESRCH") throw error; }
    }
  }
}

function start(folder, args) {
  const child = spawn(process.execPath, args, {
    cwd: fileURLToPath(new URL("../" + folder + "/", import.meta.url)),
    stdio: "inherit", detached: !windows, windowsHide: true,
  });
  children.add(child);
  child.once("error", error => {
    console.error(folder + " failed to start:", error.message);
    stop(1);
  });
  child.once("exit", (code, signal) => {
    children.delete(child);
    stop(code ?? (signal === "SIGINT" ? 130 : 1));
  });
}

process.once("SIGINT", () => stop(130));
process.once("SIGTERM", () => stop(143));
start("backend", ["--watch", "server.js"]);
start("frontend", ["node_modules/vite/bin/vite.js"]);
