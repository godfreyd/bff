import Redis from 'ioredis';
import { env } from '../config/env';

const isRedisEnabled = process.env.CACHE_CLIENT === "redis";

export const redis = isRedisEnabled && env.REDIS_URL
	? new Redis(env.REDIS_URL)
	: null;