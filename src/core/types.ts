import type { ZodTypeAny } from "zod";

export type CapabilityContext = {
  requestId: string;
  userId?: string;
};

export type CapabilityResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: CapabilityError };

export type CapabilityError = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export type Capability = {
  name: string;
  description: string;
  schema: ZodTypeAny;
  execute: (input: unknown, ctx: CapabilityContext) => Promise<unknown>;
};

export type ActionProposal = {
  capability: string;
  input: unknown;
  raw?: string;
};

export type Router = {
  propose: (params: {
    message: string;
    capabilities: Capability[];
    history: EngineTurn[];
  }) => Promise<ActionProposal>;
};

export type EngineTurn = {
  role: "user" | "system" | "capability";
  content: string;
  capability?: string;
  metadata?: Record<string, unknown>;
};

export type EngineState = {
  requestId: string;
  turns: EngineTurn[];
  step: number;
  status: "running" | "completed" | "failed";
  lastError?: CapabilityError;
};

export type EngineConfig = {
  router: Router;
  capabilities: Capability[];
  maxSteps?: number;
  onStep?: (event: EngineStepEvent) => void;
};

export type EngineStepEvent =
  | { type: "route"; proposal: ActionProposal }
  | { type: "validate"; capability: string; valid: boolean; issues?: string[] }
  | { type: "execute"; capability: string; result: CapabilityResult }
  | { type: "complete"; summary: string }
  | { type: "error"; error: CapabilityError };

export type EngineRunResult = {
  state: EngineState;
  summary: string;
};
