import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getListeningPids(targetPort) {
  try {
    const out = execFileSync(
      "lsof",
      ["-nP", "-t", `-iTCP:${targetPort}`, "-sTCP:LISTEN"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return Array.from(
      new Set(
        out
          .split(/\s+/)
          .map((value) => Number(value.trim()))
          .filter(
            (pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid,
          ),
      ),
    );
  } catch {
    return [];
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function freePort(targetPort) {
  const pids = getListeningPids(targetPort);
  if (!pids.length) return;

  console.log(
    `[russo] Đang dừng tiến trình chiếm cổng ${targetPort} (PID: ${pids.join(", ")})...`,
  );

  for (const pid of pids) {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* Process may have already exited. */
    }
  }

  for (let i = 0; i < 50; i += 1) {
    if (!pids.some(isAlive)) break;
    await sleep(100);
  }

  const remaining = pids.filter(isAlive);
  if (remaining.length) {
    console.log(
      `[russo] Buộc dừng tiến trình chưa thoát (PID: ${remaining.join(", ")})...`,
    );
    for (const pid of remaining) {
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        /* Ignore already exited process. */
      }
    }
    await sleep(200);
  }
}

async function main() {
  await freePort(port);

  const lockFile = path.join(process.cwd(), ".next", "dev", "lock");
  if (fs.existsSync(lockFile)) {
    try {
      fs.unlinkSync(lockFile);
    } catch {
      /* Ignore if lock file cannot be removed. */
    }
  }

  const nextBin = path.join(
    process.cwd(),
    "node_modules",
    ".bin",
    process.platform === "win32" ? "next.cmd" : "next",
  );

  const child = spawn(
    nextBin,
    ["dev", "--webpack", "--hostname", host, "--port", String(port)],
    {
      stdio: "inherit",
      // Node refuses to spawn .cmd shims directly on Windows.
      shell: process.platform === "win32",
      env: {
        ...process.env,
        WATCHPACK_POLLING: process.env.WATCHPACK_POLLING || "500",
      },
    },
  );

  const forward = (signal) => {
    if (!child.killed) child.kill(signal);
  };
  process.on("SIGINT", () => forward("SIGINT"));
  process.on("SIGTERM", () => forward("SIGTERM"));

  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error("[russo] Không thể khởi động dev server:", error);
  process.exit(1);
});
