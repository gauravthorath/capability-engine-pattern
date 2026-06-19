import { describe, expect, it } from "vitest";
import { createMockRouter } from "../src/adapters/router.js";
import { defaultCapabilities } from "../src/capabilities/index.js";
import { runEngine } from "../src/core/engine.js";
import { EngineErrorCodes } from "../src/core/errors.js";
import { weatherCapability } from "../src/capabilities/weather.js";

describe("runEngine", () => {
  it("recovers when the router sends an invalid enum on the first attempt", async () => {
    const events: string[] = [];

    const result = await runEngine("What's the weather in San Francisco?", {
      router: createMockRouter(),
      capabilities: defaultCapabilities,
      maxSteps: 3,
      onStep: (event) => events.push(event.type),
    });

    expect(result.state.status).toBe("completed");
    expect(events).toContain("validate");
    expect(result.summary.toLowerCase()).toContain("san francisco");
  });

  it("fails when no capabilities are registered", async () => {
    const result = await runEngine("hello", {
      router: createMockRouter(),
      capabilities: [],
      maxSteps: 1,
    });

    expect(result.state.status).toBe("failed");
    expect(result.state.lastError?.code).toBe(EngineErrorCodes.NO_CAPABILITIES);
  });

  it("fails fast when the capability does not exist", async () => {
    const result = await runEngine("hello", {
      router: {
        propose: async () => ({
          capability: "nonexistent_tool",
          input: {},
        }),
      },
      capabilities: defaultCapabilities,
      maxSteps: 1,
    });

    expect(result.state.status).toBe("failed");
    expect(result.state.lastError?.code).toBe(EngineErrorCodes.CAPABILITY_NOT_FOUND);
  });

  it("feeds execution failures back into the router loop", async () => {
    let calls = 0;

    const result = await runEngine("weather in mars", {
      router: {
        propose: async ({ history }) => {
          calls += 1;
          const hadExecutionError = history.some((turn) =>
            turn.content.startsWith("Execution failed"),
          );

          if (!hadExecutionError) {
            return {
              capability: "get_weather",
              input: { city: "mars", units: "celsius" },
            };
          }

          return {
            capability: "get_weather",
            input: { city: "london", units: "celsius" },
          };
        },
      },
      capabilities: defaultCapabilities,
      maxSteps: 3,
    });

    expect(calls).toBe(2);
    expect(result.state.status).toBe("completed");
    expect(result.summary.toLowerCase()).toContain("london");
  });
});

describe("weatherCapability schema", () => {
  it("normalizes city casing", () => {
    const parsed = weatherCapability.schema.parse({
      city: "  London ",
      units: "celsius",
    });

    expect(parsed.city).toBe("london");
  });

  it("rejects unknown units", () => {
    const parsed = weatherCapability.schema.safeParse({
      city: "London",
      units: "kelvin",
    });

    expect(parsed.success).toBe(false);
  });
});

describe("schedule_event schema", () => {
  it("rejects human-readable calendar dates", () => {
    const calendar = defaultCapabilities.find((cap) => cap.name === "schedule_event");
    expect(calendar).toBeDefined();

    const parsed = calendar!.schema.safeParse({
      date: "June 15th",
      title: "Standup",
    });

    expect(parsed.success).toBe(false);
  });
});
