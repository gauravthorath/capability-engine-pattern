# capability-engine

Reference implementation of **Capability Engineering** — a pattern where the LLM is a probabilistic reasoner, not your runtime.

I built this after a production agent kept crashing on `"units": "metric"` and `"date": "next Tuesday"`. The model usually picked the right tool. The runtime trusted whatever JSON came back. That's not an LLM problem — it's what happens when you let token probability drive system logic.

Capability Engineering fixes that by stripping operational duties from the model and wrapping it in deterministic code boundaries.

## Prompt Engineering vs Capability Engineering

| Feature | Prompt Engineering (Probabilistic) | Capability Engineering (Deterministic) |
|---|---|---|
| **Routing** | Raw text instructions in a massive system prompt | Native tool/function calling mapped to application code |
| **Data validation** | "Please output valid JSON" | Runtime enforcement with Zod schemas |
| **State management** | Hoping the model remembers loop history in context | External code-driven state machine (`EngineState`) |
| **Error handling** | "If you hit an error, try to fix it yourself" | `try/catch` + programmatic error feedback to the router |

This repo implements the right column.

## The core insight

When an LLM generates text, it operates on a probability space of token sequences:

```
P(w_t | w_{<t})
```

Every step widens your error boundary because the model can drift — wrong enums, human-readable dates, hallucinated tool names.

Capability Engineering shrinks that space to a finite set of schema-validated actions **A**. The model proposes `{ tool, args }`. Your code validates before anything executes. If validation or execution fails, the state machine feeds the error back and retries — no prompt prayer required.

```
S_{t+1} = f(S_t, A_t)    where A_t ∈ A (Zod-validated capabilities)
```

The LLM proposes. Code executes.

## Quick start

```bash
pnpm install   # or npm install
pnpm run demo
```

`demo` runs both sides:

1. **Prompt Engineering** — trusts model output; weather accepts bad units, calendar stores bad dates
2. **Capability Engineering** — validates, recovers, completes

```bash
pnpm run demo:fragile   # fragile executor — no Zod gate
pnpm run demo:engine    # engine loop with retry
pnpm run dev -- "What's the weather in Tokyo?"
```

Live LLM routing (optional):

```bash
cp .env.example .env
# OPENAI_API_KEY=...  ROUTER_MODE=openai
pnpm run dev -- "Add a note: buy milk"
```

## Architecture

```
User message
    ↓
┌─────────────────────────────────────┐
│  State machine (EngineState)        │  ← code owns state, not context window
│  step, turns, status                │
└─────────────────────────────────────┘
    ↓
Router (LLM tool calling API)
    ↓ proposes { capability, input }
Zod schema validation               ← hard gate
    ↓ on failure: append error turn, retry
try/catch execution                 ← hard gate
    ↓ on failure: append error turn, retry
Structured result
```

### What the LLM does

- Pick a tool from a registered capability set
- Propose arguments

### What code does

- Validate shapes (Zod)
- Track state (`EngineState.turns`, `step`, `status`)
- Execute capabilities
- Catch errors and loop programmatically

See `src/demo/prompt-engineering.ts` for the bloated system-prompt anti-pattern this replaces (~830 chars).

## Project layout

```
src/
  core/           # state machine, engine loop, capability defs
  capabilities/   # weather, notes, calendar
  adapters/       # mock router + OpenAI tool-calling router
  demo/           # prompt-engineering vs fragile executor comparison
  cli/            # demo + interactive runner
```

### Adding a capability

From the repo root (before publishing):

```ts
import { z } from "zod";
import { defineCapability } from "./src/core/capability.js";

export const notesCapability = defineCapability({
  name: "manage_notes",
  description: "List or append items to a named note list",
  schema: z.object({
    list: z.string().default("default"),
    action: z.enum(["list", "add"]),
    text: z.string().optional(),
  }),
  execute: async (input) => {
    // your store / API call
    return { list: input.list, items: [] };
  },
});
```

Wire it into the engine:

```ts
import { runEngine, createMockRouter } from "./src/index.js";

await runEngine("list my notes", {
  router: createMockRouter(),
  capabilities: [notesCapability],
  onStep: (event) => console.log(event.type),
});
```

After `pnpm run build`, the same imports work from the package entry (`capability-engine`).

## Why Zod at the boundary

JSON Schema sent to the model is a routing hint. Zod at runtime is enforcement.

The OpenAI adapter maps tools to function definitions, but `engine.ts` always re-validates with Zod before `execute()` runs. The model never touches your data layer directly.

## Error codes

| Code | Meaning |
|------|---------|
| `VALIDATION_FAILED` | Model proposed a tool with invalid args — fed back to router |
| `EXECUTION_FAILED` | Valid input, handler threw — fed back to router |
| `CAPABILITY_NOT_FOUND` | Model hallucinated a tool name |
| `NO_CAPABILITIES` | Engine started with an empty capability list |
| `MAX_STEPS_EXCEEDED` | Retry loop didn't converge |
| `ROUTER_FAILED` | Upstream LLM error |

## Scripts

| Command | What it does |
|---------|--------------|
| `pnpm run demo` | Prompt Engineering vs Capability Engineering |
| `pnpm run demo:fragile` | Fragile executor (no validation) |
| `pnpm run demo:engine` | Engine loop with recovery |
| `pnpm run dev -- "<msg>"` | Run one message through the engine |
| `pnpm test` | Vitest suite |
| `pnpm run build` | Compile to `dist/` |

`cap-engine` is also available after build (`pnpm run build && npx cap-engine "..."`).

## Production notes

Before shipping inside a real service, I'd add:

- **Idempotency keys** on write capabilities
- **OpenTelemetry** via the `onStep` hook
- **Auth context** on `CapabilityContext` (tenant, scopes)
- **Rate limits** per capability
- **Human approval** gate for destructive capabilities

The mock router returns bad payloads on the first attempt so the demo can show recovery. Validation still belongs in runtime code, not instruction #4 of the system prompt.

## Known limitations

- OpenAI router uses a hand-written JSON Schema map, not full Zod introspection
- No streaming yet
- Capabilities are in-memory

## License

MIT
