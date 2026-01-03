export type ProjectionSchema =
	| string
	| ProjectionField
	| { [key: string]: ProjectionSchema };

export type ProjectionField = {
	$path?: string;
	$map?: { [key: string]: ProjectionSchema };
	$slice?: number;

	$default?: any;
	$transform?: (value: any, ctx: ProjectionContext) => any;
	$required?: boolean;
	$logMissing?: boolean;
};

export type ProjectionMode = 'strict' | 'soft';

export type ProjectionContext = {
	mode: ProjectionMode;
	logger?: (msg: string, meta?: any) => void;
	path?: string;
};
