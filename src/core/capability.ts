import type { ZodType } from "zod";
import type { Capability, CapabilityContext } from "./types.js";

export const defineCapability = <TInput, TOutput>(config: {
  name: string;
  description: string;
  schema: ZodType<TInput>;
  execute: (input: TInput, ctx: CapabilityContext) => Promise<TOutput>;
}): Capability => ({
  name: config.name,
  description: config.description,
  schema: config.schema,
  execute: (input, ctx) => config.execute(input as TInput, ctx),
});

export const capabilityRegistry = (capabilities: Capability[]) => {
  const byName = new Map(capabilities.map((cap) => [cap.name, cap]));

  return {
    all: () => [...byName.values()],
    get: (name: string) => byName.get(name),
    names: () => [...byName.keys()],
  };
};
