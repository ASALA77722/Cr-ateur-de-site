import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response, NextFunction } from 'express';
import { rateLimitByIp } from '../server/rateLimit.ts';

function runMiddleware(middleware: ReturnType<typeof rateLimitByIp>, ip: string) {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let payload: unknown;
  let continued = false;
  const req = { ip, socket: { remoteAddress: ip } } as unknown as Request;
  const res = {
    setHeader(name: string, value: string) { headers.set(name, value); return this; },
    status(code: number) { statusCode = code; return this; },
    json(body: unknown) { payload = body; return this; },
  } as unknown as Response;
  middleware(req, res, (() => { continued = true; }) as NextFunction);
  return { headers, statusCode, payload, continued };
}

test('rate limiter allows configured requests then returns 429 and retry headers', () => {
  const limiter = rateLimitByIp({ limit: 2, windowMs: 60_000, message: 'slow down' });
  const first = runMiddleware(limiter, '192.0.2.1');
  const second = runMiddleware(limiter, '192.0.2.1');
  const third = runMiddleware(limiter, '192.0.2.1');
  assert.equal(first.statusCode, 200);
  assert.equal(first.headers.get('RateLimit-Remaining'), '1');
  assert.equal(second.statusCode, 200);
  assert.equal(second.headers.get('RateLimit-Remaining'), '0');
  assert.equal(third.statusCode, 429);
  assert.equal(third.headers.get('Retry-After') !== undefined, true);
  assert.equal(third.continued, false);
});

test('rate limits are isolated per client IP', () => {
  const limiter = rateLimitByIp({ limit: 1, windowMs: 60_000, message: 'slow down' });
  runMiddleware(limiter, '192.0.2.2');
  assert.equal(runMiddleware(limiter, '192.0.2.2').statusCode, 429);
  assert.equal(runMiddleware(limiter, '192.0.2.3').statusCode, 200);
});
