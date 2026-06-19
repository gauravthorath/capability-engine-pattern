import { randomUUID } from "node:crypto";
import type { EngineState, EngineTurn } from "./types.js";

export const createEngineState = (requestId = randomUUID()): EngineState => ({
  requestId,
  turns: [],
  step: 0,
  status: "running",
});

export const advanceStep = (state: EngineState): EngineState => ({
  ...state,
  step: state.step + 1,
});

export const appendTurn = (state: EngineState, turn: EngineTurn): EngineState => ({
  ...state,
  turns: [...state.turns, turn],
});

export const markCompleted = (state: EngineState): EngineState => ({
  ...state,
  status: "completed",
});

export const markFailed = (
  state: EngineState,
  error: EngineState["lastError"],
): EngineState => ({
  ...state,
  status: "failed",
  lastError: error,
});

// Last N turns — enough for a retry without stuffing the router context.
export const getConversationWindow = (turns: EngineTurn[], limit = 8) =>
  turns.slice(-limit);
