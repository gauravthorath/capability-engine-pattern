import type { CapabilityError } from "./types.js";

export const EngineErrorCodes = {
  CAPABILITY_NOT_FOUND: "CAPABILITY_NOT_FOUND",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  EXECUTION_FAILED: "EXECUTION_FAILED",
  ROUTER_FAILED: "ROUTER_FAILED",
  MAX_STEPS_EXCEEDED: "MAX_STEPS_EXCEEDED",
  NO_CAPABILITIES: "NO_CAPABILITIES",
} as const;

export type EngineErrorCode =
  (typeof EngineErrorCodes)[keyof typeof EngineErrorCodes];

export const createError = (
  code: EngineErrorCode,
  message: string,
  details?: Record<string, unknown>,
): CapabilityError => ({
  code,
  message,
  details,
});

export const formatZodIssues = (issues: { path: (string | number)[]; message: string }[]) =>
  issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "root";
    return `${path}: ${issue.message}`;
  });
