import { z } from 'zod';
import dotenv from 'dotenv';

if (process.env.NODE_ENV !== 'production') {
	dotenv.config({
		path: '.env.local',
		override: true
	});
}

const envSchema = z.object({
	PORT: z.string().transform(Number),
	DESKTOP_API_URL: z.string().url(),
	REDIS_URL: z.string().optional(),
	CACHE_CLIENT: z.enum(['redis', 'memory']).catch('memory'),
	ALLOWED_ORIGINS: z.string().optional(),
	RATE_LIMIT: z.string().transform(Number),
	METRICS_RATE_LIMIT: z.string().transform(Number)
});

export const env = envSchema.parse(process.env);
