import { readFile } from "node:fs/promises";
import { MemoryPilot } from "../memoryStudy/pilot.js";
import { serveMemoryPilot } from "../memoryStudy/server.js";

const [command, ...args] = process.argv.slice(2);
try {
  const flags = new Map<string, string>();
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]; const value = args[index + 1];
    if (!key?.startsWith("--") || !value || flags.has(key)) throw new Error("invalid_cli_arguments");
    flags.set(key, value);
  }
  const allowed = new Set(["--root", "--case", "--mode", "--strategy", "--thread", "--input", "--review", "--port", "--name", "--output", "--origin", "--reference", "--checkpoint"]);
  for (const key of flags.keys()) if (!allowed.has(key)) throw new Error("unknown_flag:" + key);
  const root = flags.get("--root");
  if (!root) throw new Error("explicit_absolute_root_required");
  let pilot = new MemoryPilot(root);
  let result: unknown;
  switch (command) {
    case "init-checkpoint": {
      const reference = flags.get("--reference"), checkpoint = flags.get("--checkpoint");
      if (!reference || !checkpoint) throw new Error("reference_export_and_checkpoint_required");
      pilot = await MemoryPilot.initializeNoHistoryCheckpoint(root, reference, checkpoint);
      result = await pilot.status(); break;
    }
    case "init": {
      const casePath = flags.get("--case");
      if (!casePath) throw new Error("case_directory_required");
      const mode = flags.get("--mode") ?? "manual-development";
      if (mode !== "manual-development" && mode !== "infrastructure-test") throw new Error("invalid_mode");
      pilot = await MemoryPilot.initialize(root, casePath, mode, flags.get("--strategy"));
      result = await pilot.status(); break;
    }
    case "status": result = await pilot.status(); break;
    case "next": result = await pilot.next(flags.get("--thread")); break;
    case "record": {
      const input = flags.get("--input"); if (!input) throw new Error("response_file_required");
      result = await pilot.record(JSON.parse(await readFile(input, "utf8"))); break;
    }
    case "report": {
      const input = flags.get("--input"); if (!input) throw new Error("independent_ratings_file_required");
      result = await pilot.report(JSON.parse(await readFile(input, "utf8"))); break;
    }
    case "close": {
      const review = flags.get("--review");
      result = await pilot.close(review ? JSON.parse(await readFile(review, "utf8")) : undefined); break;
    }
    case "snapshot": {
      const name = flags.get("--name"); if (!name) throw new Error("snapshot_name_required");
      result = await pilot.snapshot(name); break;
    }
    case "branch": {
      const output = flags.get("--output"); const name = flags.get("--name");
      if (!output || !name) throw new Error("snapshot_name_and_new_output_required");
      result = await pilot.branch(name, output); break;
    }
    case "export-executor": {
      const output = flags.get("--output"), origin = flags.get("--origin");
      if (!output || !origin) throw new Error("new_absolute_output_and_loopback_origin_required");
      result = await pilot.exportExecutor(output, origin); break;
    }
    case "reset": case "export-judge": case "export-reference": {
      const output = flags.get("--output"); if (!output) throw new Error("new_absolute_output_required");
      result = command === "reset" ? await pilot.reset(output) : command === "export-reference" ? await pilot.exportReference(output) : await pilot.exportJudge(output); break;
    }
    case "serve": {
      await pilot.status();
      const port = Number(flags.get("--port") ?? 0);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("invalid_port");
      const { origin } = await serveMemoryPilot(pilot, port);
      result = { origin, instruction: "Append agentPath from next to this origin. The server exposes no controller or evaluator routes." };
      break;
    }
    default: throw new Error("usage: memory:pilot init|init-checkpoint|status|serve|next|record|close|snapshot|branch|reset|export-executor|export-reference|export-judge|report --root <absolute-root>");
  }
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
} catch (error) {
  process.stderr.write((error instanceof Error ? error.message : "memory_pilot_failed") + "\n");
  process.exitCode = 1;
}
