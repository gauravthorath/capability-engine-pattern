import chalk from "chalk";
import type { EngineStepEvent } from "../core/types.js";

export const printStep = (event: EngineStepEvent) => {
  switch (event.type) {
    case "route":
      console.log(
        chalk.cyan("→ route"),
        chalk.dim(event.proposal.capability),
        chalk.gray(JSON.stringify(event.proposal.input)),
      );
      if (event.proposal.raw) {
        console.log(chalk.dim(`  raw: ${event.proposal.raw}`));
      }
      break;
    case "validate":
      if (event.valid) {
        console.log(chalk.green("✓ validate"), event.capability);
      } else {
        console.log(chalk.yellow("✗ validate"), event.capability);
        for (const issue of event.issues ?? []) {
          console.log(chalk.yellow(`  - ${issue}`));
        }
      }
      break;
    case "execute":
      if (event.result.ok) {
        console.log(chalk.green("✓ execute"), event.capability);
      } else {
        console.log(chalk.red("✗ execute"), event.capability, event.result.error.code);
      }
      break;
    case "complete":
      console.log(chalk.bold.green(`\n${event.summary}`));
      break;
    case "error":
      console.log(chalk.red("✗ error"), event.error.code, "-", event.error.message);
      break;
  }
};
