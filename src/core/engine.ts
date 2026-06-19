import { capabilityRegistry } from "./capability.js";
import { createError, EngineErrorCodes, formatZodIssues } from "./errors.js";
import {
	advanceStep,
	appendTurn,
	createEngineState,
	getConversationWindow,
	markCompleted,
	markFailed,
} from "./state.js";
import type {
	ActionProposal,
	CapabilityResult,
	EngineConfig,
	EngineRunResult,
	EngineStepEvent,
} from "./types.js";

const DEFAULT_MAX_STEPS = 5;

const emit = (config: EngineConfig, event: EngineStepEvent) => {
	config.onStep?.(event);
};

export const runEngine = async (
	message: string,
	config: EngineConfig,
): Promise<EngineRunResult> => {
	const registry = capabilityRegistry(config.capabilities);
	const maxSteps = config.maxSteps ?? DEFAULT_MAX_STEPS;

	if (registry.all().length === 0) {
		const error = createError(
			EngineErrorCodes.NO_CAPABILITIES,
			"No capabilities registered for this engine instance",
		);
		const state = markFailed(createEngineState(), error);
		emit(config, { type: "error", error });
		return { state, summary: error.message };
	}

	let state = createEngineState();
	state = appendTurn(state, { role: "user", content: message });

	for (let step = 0; step < maxSteps; step += 1) {
		state = advanceStep(state);
		let proposal: ActionProposal;

		try {
			proposal = await config.router.propose({
				message,
				capabilities: registry.all(),
				history: getConversationWindow(state.turns),
			});
		} catch (cause) {
			const error = createError(
				EngineErrorCodes.ROUTER_FAILED,
				"Router failed to produce an action proposal",
				{ cause: cause instanceof Error ? cause.message : String(cause) },
			);
			state = markFailed(state, error);
			emit(config, { type: "error", error });
			return { state, summary: error.message };
		}

		emit(config, { type: "route", proposal });

		const capability = registry.get(proposal.capability);
		if (!capability) {
			const error = createError(
				EngineErrorCodes.CAPABILITY_NOT_FOUND,
				`Unknown capability: ${proposal.capability}`,
				{ available: registry.names() },
			);
			state = markFailed(state, error);
			emit(config, { type: "error", error });
			return { state, summary: error.message };
		}

		const parsed = capability.schema.safeParse(proposal.input);
		if (!parsed.success) {
			const issues = formatZodIssues(parsed.error.issues);
			const error = createError(
				EngineErrorCodes.VALIDATION_FAILED,
				`Input for '${capability.name}' failed schema validation`,
				{ issues, rawInput: proposal.input },
			);

			emit(config, {
				type: "validate",
				capability: capability.name,
				valid: false,
				issues,
			});

			state = appendTurn(state, {
				role: "system",
				content: `Validation rejected: ${issues.join("; ")}`,
				metadata: { error },
			});

			continue;
		}

		emit(config, {
			type: "validate",
			capability: capability.name,
			valid: true,
		});

		let result: CapabilityResult;

		try {
			const data = await capability.execute(parsed.data, {
				requestId: state.requestId,
			});
			result = { ok: true, data };
		} catch (cause) {
			const error = createError(
				EngineErrorCodes.EXECUTION_FAILED,
				`Capability '${capability.name}' threw during execution`,
				{ cause: cause instanceof Error ? cause.message : String(cause) },
			);
			result = { ok: false, error };
		}

		emit(config, { type: "execute", capability: capability.name, result });

		if (!result.ok) {
			state = appendTurn(state, {
				role: "system",
				content: `Execution failed: ${result.error.message}`,
				metadata: { error: result.error },
			});

			continue;
		}

		const serialized =
			typeof result.data === "string"
				? result.data
				: JSON.stringify(result.data, null, 2);

		state = appendTurn(state, {
			role: "capability",
			capability: capability.name,
			content: serialized,
		});

		const summary = buildSummary(capability.name, result.data);
		state = markCompleted(state);
		emit(config, { type: "complete", summary });

		return { state, summary };
	}

	const error = createError(
		EngineErrorCodes.MAX_STEPS_EXCEEDED,
		`Engine exceeded max steps (${maxSteps}) without completing`,
	);
	state = markFailed(state, error);
	emit(config, { type: "error", error });
	return { state, summary: error.message };
};

const buildSummary = (capabilityName: string, data: unknown): string => {
	if (
		data &&
		typeof data === "object" &&
		"summary" in data &&
		typeof data.summary === "string"
	) {
		return data.summary;
	}

	return `Completed via ${capabilityName}`;
};
