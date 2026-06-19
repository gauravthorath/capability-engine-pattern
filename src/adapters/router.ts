import type { ActionProposal, Capability, Router } from "../core/types.js";

type MockScenario = {
	match: RegExp;
	proposal: ActionProposal;
};

const extractNoteText = (message: string) => {
	const match = message.match(/add\s+(?:a\s+)?note[:\s-]+(.+)/i);
	return match?.[1]?.trim() || "Reminder";
};

export const createMockRouter = (scenarios?: MockScenario[]): Router => ({
	propose: async ({ message, capabilities, history }) => {
		const custom = scenarios?.find((scenario) => scenario.match.test(message));
		if (custom) {
			return custom.proposal;
		}

		const validationFailures = history.filter((turn) =>
			turn.content.startsWith("Validation rejected"),
		).length;

		if (/weather|temperature|forecast/i.test(message)) {
			if (validationFailures === 0) {
				return {
					capability: "get_weather",
					input: {
						city: "San Francisco",
						units: "metric",
					},
					raw: "get_weather({ city: 'San Francisco', units: 'metric' })",
				};
			}

			return {
				capability: "get_weather",
				input: { city: "san francisco", units: "celsius" },
			};
		}

		if (/note|todo|remind/i.test(message)) {
			const isAdd = /add|create|append/i.test(message);
			return {
				capability: "manage_notes",
				input: isAdd
					? { action: "add", list: "default", text: extractNoteText(message) }
					: { action: "list", list: "default" },
			};
		}

		if (/schedule|calendar|meeting/i.test(message)) {
			if (validationFailures === 0) {
				return {
					capability: "schedule_event",
					input: {
						date: "June 15th",
						title: "Standup",
					},
				};
			}

			return {
				capability: "schedule_event",
				input: {
					date: "2026-06-15",
					title: "Standup",
					durationMinutes: 30,
				},
			};
		}

		const fallback = capabilities[0];
		return {
			capability: fallback?.name ?? "get_weather",
			input: {},
		};
	},
});

export const createOpenAiRouter = (config: {
	apiKey: string;
	model?: string;
}): Router => {
	const model = config.model ?? "gpt-4o-mini";

	return {
		propose: async ({ message, capabilities, history }) => {
			const toolDefs = capabilities.map((cap) => ({
				type: "function" as const,
				function: {
					name: cap.name,
					description: cap.description,
					parameters: zodToJsonSchema(cap),
				},
			}));

			const response = await fetch(
				"https://api.openai.com/v1/chat/completions",
				{
					method: "POST",
					headers: {
						Authorization: `Bearer ${config.apiKey}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						model,
						temperature: 0,
						messages: [
							{
								role: "system",
								content:
									"Pick one registered tool per turn. Match argument shapes to the tool schema. If prior turns mention validation or execution errors, correct the next proposal.",
							},
							{ role: "user", content: message },
							...history.map((turn) => ({
								role: turn.role === "capability" ? "assistant" : "system",
								content: turn.content,
							})),
						],
						tools: toolDefs,
						tool_choice: "required",
					}),
				},
			);

			if (!response.ok) {
				const body = await response.text();
				throw new Error(`OpenAI router error (${response.status}): ${body}`);
			}

			const payload = (await response.json()) as {
				choices: {
					message: {
						tool_calls?: { function: { name: string; arguments: string } }[];
					};
				}[];
			};

			const toolCall = payload.choices[0]?.message.tool_calls?.[0];
			if (!toolCall) {
				throw new Error("OpenAI router returned no tool call");
			}

			return {
				capability: toolCall.function.name,
				input: JSON.parse(toolCall.function.arguments),
				raw: toolCall.function.arguments,
			};
		},
	};
};

// Hand-maintained per capability — OpenAI only needs a routing hint; Zod enforces at runtime.
const zodToJsonSchema = (capability: Capability) => {
	if (capability.name === "get_weather") {
		return {
			type: "object",
			properties: {
				city: { type: "string" },
				units: { type: "string", enum: ["celsius", "fahrenheit"] },
			},
			required: ["city"],
		};
	}

	if (capability.name === "manage_notes") {
		return {
			type: "object",
			properties: {
				list: { type: "string" },
				action: { type: "string", enum: ["list", "add"] },
				text: { type: "string" },
			},
			required: ["action"],
		};
	}

	if (capability.name === "schedule_event") {
		return {
			type: "object",
			properties: {
				date: { type: "string", description: "YYYY-MM-DD" },
				title: { type: "string" },
				durationMinutes: { type: "number" },
			},
			required: ["date", "title"],
		};
	}

	return { type: "object", properties: {} };
};
