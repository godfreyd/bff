import CircuitBreaker from 'opossum';
import { breakerErrors, breakerFallbacks, breakerState } from '../observability/metrics/breaker';

type AsyncFn = (...args: any[]) => Promise<any>;

type BreakerOptions = {
	timeout?: number;
	errorThresholdPercentage?: number;
	resetTimeout?: number;
	name?: string;
};

const breakers = new Map<string, CircuitBreaker>();

export function createBreaker<T extends AsyncFn>(
	fn: T,
	options: BreakerOptions = {}
): T {
	const name = options.name ?? fn.name ?? 'anonymous';

	if (!breakers.has(name)) {
		const breaker = new CircuitBreaker(fn, {
			timeout: options.timeout ?? 6000,
			errorThresholdPercentage: options.errorThresholdPercentage ?? 50,
			resetTimeout: options.resetTimeout ?? 10_000,
		});

		breaker.on('open', () => {
			breakerState.set({ name }, 1);
		});

		breaker.on('halfOpen', () => {
			breakerState.set({ name }, 2);
		});

		breaker.on('close', () => {
			breakerState.set({ name }, 0);
		});

		breaker.on('failure', () => {
			breakerErrors.inc({ name });
		});

		breaker.fallback(() => {
			breakerFallbacks.inc({ name });
			throw new Error(`Circuit breaker open: ${name}`);
		});

		breakers.set(name, breaker);
		breakerState.set({ name }, 0);
	}

	const breaker = breakers.get(name)!;

	return (async (...args: Parameters<T>) => {
		return breaker.fire(...args);
	}) as T;
}
