import { request, Agent } from 'undici';
import { env } from '../config/env';
import { STATUS_CODES } from '../constants/statusCodes';
import {
  upstreamErrors,
  upstreamLatency,
  upstreamRetries,
} from '../observability/metrics/upstream';

const DEFAULT_TIMEOUT_MS = 3000;
const CRITICAL_TIMEOUT_MS = 5000;
const MAX_RETRIES = 2;
const CRITICAL_MAX_RETRIES = 3;
const INITIAL_BACKOFF_MS = 100;

type HttpStatus = 'ok' | 'error' | 'timeout';
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

type RequestMeta = {
  /** Logical endpoint name. Never include IDs or query params */
  endpoint: string;
  /** Whether this endpoint is critical for alerting priority */
  critical?: boolean;
};

type MetricLabels = {
  service: string;
  endpoint: string;
  status: HttpStatus;
};

class TimeoutError extends Error {
  constructor() {
    super('Request timeout');
    this.name = 'TimeoutError';
  }
}

class HttpError extends Error {
  constructor(public statusCode: number, message?: string) {
    super(message || `HTTP ${statusCode}`);
    this.name = 'HttpError';
  }
}

class InvalidJsonError extends Error {
  constructor() {
    super('Invalid JSON response');
    this.name = 'InvalidJsonError';
  }
}

/** Exponential backoff delay with jitter to prevent thundering herd */
function backoffDelay(attempt: number): Promise<void> {
  const exponential = INITIAL_BACKOFF_MS * 2 ** attempt;
  const jitter = 0.8 + Math.random() * 0.4; // 80-120% of base delay
  const ms = exponential * jitter;
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Determines HTTP status category */
function getHttpStatus(error: unknown, statusCode?: number): HttpStatus {
  if (error instanceof TimeoutError) return 'timeout';
  if (statusCode && STATUS_CODES.isSuccess(statusCode)) return 'ok';
  return 'error';
}

/** Check if error should be retried */
function isRetriableError(error: unknown, statusCode?: number): boolean {
  // Don't retry client errors (4xx)
  if (statusCode && STATUS_CODES.isClientError(statusCode)) {
    return false;
  }
  
  // Don't retry JSON parse errors
  if (error instanceof InvalidJsonError) {
    return false;
  }
  
  // Retry timeouts and server errors (5xx)
  return true;
}

class MetricsRecorder {
  private serviceName: string;

  constructor(serviceName: string) {
    this.serviceName = serviceName;
  }

  recordSuccess(endpoint: string, durationMs: number): void {
    const labels: MetricLabels = {
      service: this.serviceName,
      endpoint,
      status: 'ok',
    };

    upstreamLatency.observe(labels, durationMs);
  }

  recordFailure(
    endpoint: string,
    durationMs: number,
    error: unknown,
    statusCode?: number
  ): void {
    const status = getHttpStatus(error, statusCode);
    
    const labels: MetricLabels = {
      service: this.serviceName,
      endpoint,
      status,
    };

    upstreamErrors.inc({
      service: this.serviceName,
      endpoint
    });

    upstreamLatency.observe(labels, durationMs);
  }

  recordRetry(endpoint: string): void {
    upstreamRetries.inc({
      service: this.serviceName,
      endpoint,
    });
  }
}

class RequestExecutor {
  private agent: Agent;

  constructor(
    private baseURL: string,
    private metrics: MetricsRecorder
  ) {
    // undici Agent with connection pooling and keep-alive
    this.agent = new Agent({
      keepAliveTimeout: 10000,
      keepAliveMaxTimeout: 60000,
      pipelining: 1,
      connections: 100,
    });
  }

  async execute<T>(
    path: string,
    options: {
      method: HttpMethod;
      headers?: Record<string, string>;
      body?: string;
    },
    meta: RequestMeta
  ): Promise<T> {
    const startTime = Date.now();
    const overallTimeout = meta.critical ? CRITICAL_TIMEOUT_MS * 2 : DEFAULT_TIMEOUT_MS * 2;
    const maxRetries = meta.critical ? CRITICAL_MAX_RETRIES : MAX_RETRIES;
    const requestTimeout = meta.critical ? CRITICAL_TIMEOUT_MS : DEFAULT_TIMEOUT_MS;
    
    let lastError: unknown;

    // AbortController for overall deadline across all retries
    const overallController = new AbortController();
    const overallTimer = setTimeout(() => overallController.abort(), overallTimeout);

    try {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        // Reset status code for each attempt to avoid carrying over from previous attempts
        let statusCode: number | undefined;

        if (attempt > 0) {
          this.metrics.recordRetry(meta.endpoint);
          await backoffDelay(attempt - 1);
        }

        try {
          // undici request with timeout
          const response = await request(
            `${this.baseURL}${path}`,
            {
              method: options.method,
              headers: options.headers,
              body: options.body,
              bodyTimeout: requestTimeout,
              headersTimeout: requestTimeout,
              dispatcher: this.agent,
              signal: overallController.signal, // Overall deadline
            }
          );

          statusCode = response.statusCode;

          if (statusCode && !STATUS_CODES.isSuccess(statusCode)) {
            throw new HttpError(statusCode);
          }

          // Read and parse response
          const responseText = await response.body.text();
          
          let data: T;
          try {
            data = JSON.parse(responseText) as T;
          } catch {
            throw new InvalidJsonError();
          }

          const duration = Date.now() - startTime;
          this.metrics.recordSuccess(meta.endpoint, duration);

          return data;
        } catch (error) {
          lastError = error;

          // Normalize timeout errors
          if (this.isTimeoutError(error) || this.isAbortError(error)) {
            lastError = new TimeoutError();
          }

          // Check if we should retry
          if (!isRetriableError(lastError, statusCode)) {
            break;
          }

          // Don't retry if we've hit overall deadline
          if (overallController.signal.aborted) {
            lastError = new TimeoutError();
            break;
          }
        }
      }

      const duration = Date.now() - startTime;
      this.metrics.recordFailure(
        meta.endpoint,
        duration,
        lastError,
        undefined // statusCode is reset each attempt, don't pass stale value
      );

      throw lastError;
    } finally {
      clearTimeout(overallTimer);
    }
  }

  private isTimeoutError(error: unknown): boolean {
    if (error instanceof Error) {
      return (
        error.name === 'HeadersTimeoutError' ||
        error.name === 'BodyTimeoutError' ||
        error.message.includes('timeout')
      );
    }
    return false;
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }

  async close(): Promise<void> {
    await this.agent.close();
  }
}

class HttpClient {
  private executor: RequestExecutor;

  constructor(baseURL: string, serviceName: string = 'desktop') {
    const metrics = new MetricsRecorder(serviceName);
    this.executor = new RequestExecutor(baseURL, metrics);
  }

  async get<T>(path: string, meta: RequestMeta): Promise<T> {
    return this.executor.execute<T>(path, { method: 'GET' }, meta);
  }

  async post<T>(path: string, body: unknown, meta: RequestMeta): Promise<T> {
    return this.executor.execute<T>(
      path,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      meta
    );
  }

  async put<T>(path: string, body: unknown, meta: RequestMeta): Promise<T> {
    return this.executor.execute<T>(
      path,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      meta
    );
  }

  async patch<T>(path: string, body: unknown, meta: RequestMeta): Promise<T> {
    return this.executor.execute<T>(
      path,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      meta
    );
  }

  async delete<T>(path: string, meta: RequestMeta): Promise<T> {
    return this.executor.execute<T>(path, { method: 'DELETE' }, meta);
  }

  async close(): Promise<void> {
    await this.executor.close();
  }
}

export const httpClient = new HttpClient(env.DESKTOP_API_URL);

export { HttpClient, HttpError, TimeoutError, InvalidJsonError };
export type { RequestMeta, HttpMethod };