import { ProjectionField } from "./types";

export function isField(value: any): value is ProjectionField {
	return typeof value === 'object' && (
		'$path' in value ||
		'$map' in value ||
		'$default' in value ||
		'$transform' in value
	);
}