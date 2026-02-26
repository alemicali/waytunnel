import { runMain } from "citty";
import { mainCommand, setPassthroughArgs } from "./cli.js";

// Extract passthrough args (everything after "--") before citty's
// subcommand router sees them — otherwise it tries to match them as commands.
const ddIdx = process.argv.indexOf("--");
if (ddIdx !== -1) {
  setPassthroughArgs(process.argv.slice(ddIdx + 1));
  process.argv = process.argv.slice(0, ddIdx);
}

// Citty's subcommand router treats space-separated flag values (e.g. "--port 3000")
// as subcommand names. Merge them into "--flag=value" format to work around this.
const stringFlags = ["--port", "-p", "--provider", "--tag", "-t", "--tunnel", "--hostname", "--subdomain"];
const merged: string[] = [];
for (let i = 0; i < process.argv.length; i++) {
  const arg = process.argv[i]!;
  if (stringFlags.includes(arg) && i + 1 < process.argv.length && !process.argv[i + 1]!.startsWith("-")) {
    merged.push(`${arg}=${process.argv[i + 1]}`);
    i++;
  } else {
    merged.push(arg);
  }
}
process.argv = merged;

runMain(mainCommand);
