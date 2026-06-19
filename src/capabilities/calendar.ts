import { z } from "zod";
import { defineCapability } from "../core/capability.js";

const calendarSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
  title: z.string().min(1).max(120),
  durationMinutes: z.number().int().min(15).max(480).default(30),
});

const EVENTS: { date: string; title: string; durationMinutes: number }[] = [
  { date: "2026-06-14", title: "Architecture review", durationMinutes: 60 },
  { date: "2026-06-15", title: "YouTube filming block", durationMinutes: 120 },
];

export const calendarCapability = defineCapability({
  name: "schedule_event",
  description: "Schedule a calendar event on a specific date",
  schema: calendarSchema,
  execute: async (input) => {
    const event = {
      date: input.date,
      title: input.title,
      durationMinutes: input.durationMinutes ?? 30,
    };
    EVENTS.push(event);

    return {
      scheduled: event,
      totalEvents: EVENTS.length,
      summary: `Scheduled '${event.title}' on ${event.date} (${event.durationMinutes}m)`,
    };
  },
});
