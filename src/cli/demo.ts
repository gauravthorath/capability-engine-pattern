#!/usr/bin/env node
import chalk from "chalk";
import { createMockRouter } from "../adapters/router.js";
import { defaultCapabilities } from "../capabilities/index.js";
import { runEngine } from "../core/engine.js";
import { runFragileToolCall } from "../demo/fragile.js";
import { promptEngineeringFootprint } from "../demo/prompt-engineering.js";
import { printStep } from "./format.js";

const args = process.argv.slice(2);
const modeFlagIndex = args.indexOf("--mode");
const mode =
  args.find((arg) => arg.startsWith("--mode="))?.split("=")[1] ??
  (modeFlagIndex >= 0 ? args[modeFlagIndex + 1] : undefined) ??
  "both";

const scenarios = [
  {
    label: "Weather with bad units enum",
    message: "What's the weather in San Francisco?",
    fragileInput: {
      capability: "get_weather",
      input: { city: "san francisco", units: "metric" },
    },
  },
  {
    label: "Calendar with human-readable date",
    message: "Schedule a standup on June 15th",
    fragileInput: {
      capability: "schedule_event",
      input: { date: "June 15th", title: "Standup" },
    },
  },
];

const runFragileDemo = async () => {
  const footprint = promptEngineeringFootprint();

  console.log(chalk.bold("\nPrompt Engineering (probabilistic)\n"));
  console.log(
    chalk.dim(
      `System prompt: ${footprint.systemPromptChars} chars | validation: ${footprint.validation}`,
    ),
  );
  console.log(
    chalk.dim(
      `State: ${footprint.state} | errors: ${footprint.errorRecovery}\n`,
    ),
  );

  for (const scenario of scenarios) {
    console.log(chalk.white("Scenario:"), scenario.label);
    console.log(chalk.dim("User:"), scenario.message);
    console.log(chalk.dim("Model proposal:"), JSON.stringify(scenario.fragileInput.input));

    try {
      const result = await runFragileToolCall(scenario.fragileInput, defaultCapabilities);
      console.log(chalk.green("Result:"), result);
    } catch (error) {
      console.log(
        chalk.red("Crashed:"),
        error instanceof Error ? error.message : String(error),
      );
    }

    console.log("");
  }

  console.log(
    chalk.yellow(
      "No schema gate — bad units slip through as if they were valid.\n",
    ),
  );
};

const runEngineDemo = async () => {
  console.log(chalk.bold("\nCapability Engineering (deterministic)\n"));

  const router = createMockRouter();

  for (const scenario of scenarios) {
    console.log(chalk.white("Scenario:"), scenario.label);
    console.log(chalk.dim("User:"), scenario.message);
    console.log("");

    const result = await runEngine(scenario.message, {
      router,
      capabilities: defaultCapabilities,
      maxSteps: 3,
      onStep: printStep,
    });

    console.log(chalk.dim(`\nstatus: ${result.state.status} | steps: ${result.state.step}\n`));
    console.log(chalk.gray("—".repeat(60)));
    console.log("");
  }

  console.log(chalk.green("validate rejected → retry → completed.\n"));
};

if (mode === "fragile") {
  await runFragileDemo();
} else if (mode === "engine") {
  await runEngineDemo();
} else {
  await runFragileDemo();
  await runEngineDemo();
}