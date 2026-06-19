import type { Capability } from "../core/types.js";

export const runFragileToolCall = async (
  proposal: { capability: string; input: unknown },
  capabilities: Capability[],
) => {
  const capability = capabilities.find((cap) => cap.name === proposal.capability);
  if (!capability) {
    throw new Error(`Tool not found: ${proposal.capability}`);
  }

  return capability.execute(proposal.input as never, { requestId: "fragile-demo" });
};
