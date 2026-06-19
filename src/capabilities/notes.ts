import { z } from "zod";
import { defineCapability } from "../core/capability.js";

const NOTES: Record<string, string[]> = {
  default: [
    "Ship the capability engine blog post draft",
    "Review PR #412 — router retry semantics",
  ],
};

const notesSchema = z.object({
  list: z.string().min(1).default("default"),
  action: z.enum(["list", "add"]),
  text: z.string().min(1).optional(),
});

export const notesCapability = defineCapability({
  name: "manage_notes",
  description: "List or append items to an in-memory notes list",
  schema: notesSchema,
  execute: async (input) => {
    const listName = input.list ?? "default";
    const bucket = NOTES[listName] ?? (NOTES[listName] = []);

    if (input.action === "add") {
      if (!input.text) {
        throw new Error("text is required when action is 'add'");
      }
      bucket.push(input.text);
    }

    return {
      list: listName,
      items: [...bucket],
      summary:
        input.action === "add"
          ? `Added note to '${listName}'`
          : `${bucket.length} notes in '${listName}'`,
    };
  },
});
