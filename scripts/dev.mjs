import { spawn } from "node:child_process";

const children = [
  spawn("npm", ["run", "dev", "-w", "@mango-lantern/backend"], {
    stdio: "inherit",
    shell: false,
  }),
  spawn("npm", ["run", "dev", "-w", "@mango-lantern/frontend"], {
    stdio: "inherit",
    shell: false,
  }),
];

let shuttingDown = false;

function shutdown(signal = "SIGTERM") {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    shutdown(signal);
    process.exit(0);
  });
}

for (const child of children) {
  child.on("exit", (code) => {
    if (!shuttingDown && code && code !== 0) {
      shutdown();
      process.exitCode = code;
    }
  });
}
