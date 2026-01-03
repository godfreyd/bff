import { get } from "./get";
import { isField } from "./isField";
import { ProjectionContext, ProjectionSchema, ProjectionField } from "./types";

export function project(
	source: unknown,
	schema: ProjectionSchema,
	ctx: ProjectionContext
): unknown {
	if (typeof schema === 'string') {
		return get(source, schema);
	}

	if (isField(schema)) {
		return resolveField(source, schema, ctx);
	}

	const result = {} as Record<string, unknown>;
	for (const key in schema) {
		result[key] = project(source, schema[key], {
			...ctx,
			path: ctx.path ? `${ctx.path}.${key}` : key,
		});
	}
	return result;
}

function resolveField(
	source: unknown,
	field: ProjectionField,
	ctx: ProjectionContext
) {
	let value = field.$path ? get(source, field.$path) : source;

	if (value === undefined) {
		if (field.$required) {
			const msg = `Required field missing: ${ctx.path || field.$path}`;
			if (ctx.mode === 'strict') throw new Error(msg);
			ctx.logger?.(msg);
		}

		if (field.$logMissing) {
			ctx.logger?.(`Field missing: ${ctx.path}`);
		}

		value = field.$default;
	}

	if (field.$transform && value !== undefined) {
		try {
			value = field.$transform(value, ctx);
		} catch (error) {
			if (ctx.mode === 'strict') throw error;
			ctx.logger?.('Transform failed', { error, path: ctx.path });
		}
	}

	if (Array.isArray(value)) {
		const sliced = field.$slice ? value.slice(0, field.$slice) : value;
		return field.$map
			? sliced.map(val => project(val, field.$map!, ctx))
			: sliced;
	}

	if (field.$map && value !== undefined) {
		return project(value, field.$map, ctx);
	}

	return value;
}