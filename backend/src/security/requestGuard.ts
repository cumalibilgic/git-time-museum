import type { FastifyInstance } from 'fastify';
import { AppError } from '../errors.ts';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function hostOf(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    return new URL(value.includes('://') ? value : `http://${value}`);
  } catch {
    return null;
  }
}

/**
 * Protects the loopback server from other web pages: the Host check stops DNS
 * rebinding, the Origin check stops cross-site requests.
 */
export function registerRequestGuard(app: FastifyInstance, devOrigin: string | null): void {
  app.addHook('onRequest', async (request) => {
    const host = hostOf(request.headers.host);
    if (!host || !LOOPBACK_HOSTS.has(host.hostname)) {
      throw new AppError(403, 'HOST_NOT_ALLOWED', 'Requests must use a loopback host name.');
    }
    const { origin } = request.headers;
    const sameOrigin = origin === undefined || origin === `http://${host.host}`;
    if (!sameOrigin && origin !== devOrigin) {
      throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Cross-origin requests are not allowed.');
    }
    if (origin === undefined && request.headers['sec-fetch-site'] === 'cross-site') {
      if (request.url.startsWith('/api/')) {
        throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Cross-origin requests are not allowed.');
      }
    }
  });

  app.addHook('onSend', async (_request, reply) => {
    reply.headers({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; " +
        "style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; " +
        "form-action 'self'; frame-ancestors 'none'",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    });
  });
}
