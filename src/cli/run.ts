#!/usr/bin/env node
import { createMockRouter, createOpenAiRouter } from "../adapters/router.js";
import { defaultCapabilities } from "../capabilities/index.js";
import { runEngine } from "../core/engine.js";
import { printStep } from "./format.js";

const message = process.argv.slice(2).join(" ").trim();

if (!message) {
  console.log("Usage: npm run dev -- \"What's the weather in London?\"");
  process.exit(1);
}

const routerMode = process.env.ROUTER_MODE ?? "mock";
const router =
  routerMode === "openai"
    ? createOpenAiRouter({
        apiKey: process.env.OPENAI_API_KEY ?? "",
        model: process.env.OPENAI_MODEL,
      })
    : createMockRouter();

const result = await runEngine(message, {
  router,
  capabilities: defaultCapabilities,
  onStep: printStep,
});

process.exit(result.state.status === "completed" ? 0 : 1);
