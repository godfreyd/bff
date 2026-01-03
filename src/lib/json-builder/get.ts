export function get(obj: any, path?: string): any {
	if (!obj || !path) return undefined;

	return path
		.replace(/\[(\w+)\]/g, '.$1')
		.split('.')
		.reduce((acc, key) => acc?.[key], obj);
}
