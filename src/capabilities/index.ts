import type { Capability } from "../core/types.js";
import { calendarCapability } from "./calendar.js";
import { notesCapability } from "./notes.js";
import { weatherCapability } from "./weather.js";

export const defaultCapabilities: Capability[] = [
  weatherCapability,
  notesCapability,
  calendarCapability,
];

export { weatherCapability, notesCapability, calendarCapability };
