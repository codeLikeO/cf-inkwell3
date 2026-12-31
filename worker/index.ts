import { errorMessage } from "../shared/errors";
import type { Env } from "./env";
import { HTTPError, cookie, digest, encoder, hex, json, now, readJSON, tokenFrom } from "./http";
import { routeBooks } from "./books";

const sessionDuration = 7 * 24 * 3600;

const LOGIN_WINDOW = 900;
const LOGIN_IP_LIMIT = 10;
const LOGIN_GLOBAL_LIMIT = 300;

function cleanup(env: Env) {
  return env.DB.batch([
    env.DB.prepare('DELETE FROM login_attempts WHERE expires_at < ?').bind(now()),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
  ]);
}

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (!env.ADMIN_USERNAME || env.ADMIN_USERNAME.length > 200 || !env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16 || env.ADMIN_PASSWORD.length > 1024 || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    throw new HTTPError(503, 'NOT_CONFIGURED');
  }
  if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('Origin') !== url.origin) throw new HTTPError(403, 'ORIGIN_MISMATCH');
  const credentialVersion = await digest(JSON.stringify([env.ADMIN_USERNAME, env.ADMIN_PASSWORD, env.SESSION_SECRET]));

  if (url.pathname === '/api/login') {
    if (request.method !== 'POST') throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
    const window = Math.floor(now() / LOGIN_WINDOW);
    const ipHash = await digest(`${env.SESSION_SECRET}:${request.headers.get('CF-Connecting-IP') || 'local'}`);
    const ipBucket = `${ipHash}:${window}`;
    const globalBucket = `global:${window}`;
    const counts = await env.DB.batch<any>([
      env.DB.prepare('SELECT attempts FROM login_attempts WHERE bucket = ?').bind(ipBucket),
      env.DB.prepare('SELECT attempts FROM login_attempts WHERE bucket = ?').bind(globalBucket),
      env.DB.prepare('SELECT last_ip_hash AS lastIpHash FROM login_state WHERE id = 1'),
    ]);
    const ipAttempts = Number(counts[0].results[0]?.attempts ?? 0);
    const globalAttempts = Number(counts[1].results[0]?.attempts ?? 0);
    const lastIpHash = String(counts[2].results[0]?.lastIpHash ?? '');
    const retryAfter = (window + 1) * LOGIN_WINDOW - now();
    if (ipAttempts >= LOGIN_IP_LIMIT) throw new HTTPError(429, 'RATE_LIMITED', { 'Retry-After': String(retryAfter) });
    // IP 由 Cloudflare 注入、无法伪造；最近一次成功登录的设备绕过全局桶，
    // 避免攻击者刷满全局计数把本人锁在门外，其他来源照常受限。
    if (globalAttempts >= LOGIN_GLOBAL_LIMIT && ipHash !== lastIpHash) throw new HTTPError(429, 'RATE_LIMITED', { 'Retry-After': String(retryAfter) });

    const body = await readJSON(request, 4096);
    if (typeof body?.username !== 'string' || typeof body?.password !== 'string' || body.username.length > 200 || body.password.length > 1024) throw new HTTPError(401, 'INVALID_CREDENTIALS');
    // 凭据仅保存在 Workers Secrets。使用 HMAC 的原生验签避免字符串早退比较。
    const key = await crypto.subtle.importKey('raw', encoder.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    const expected = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify([env.ADMIN_USERNAME, env.ADMIN_PASSWORD])));
    const valid = await crypto.subtle.verify('HMAC', key, expected, encoder.encode(JSON.stringify([body.username, body.password])));
    if (!valid) {
      // 只有失败的尝试才计数，正常登录不会把账号锁死。
      await env.DB.batch([
        env.DB.prepare('INSERT INTO login_attempts VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1').bind(ipBucket, (window + 1) * LOGIN_WINDOW),
        env.DB.prepare('INSERT INTO login_attempts VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1').bind(globalBucket, (window + 1) * LOGIN_WINDOW),
      ]);
      ctx.waitUntil(cleanup(env));
      throw new HTTPError(401, 'INVALID_CREDENTIALS');
    }
    await env.DB.prepare('DELETE FROM login_attempts WHERE bucket = ?').bind(ipBucket).run();
    await env.DB.prepare('INSERT INTO login_state (id, last_ip_hash) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET last_ip_hash = excluded.last_ip_hash').bind(ipHash).run();
    ctx.waitUntil(cleanup(env));
    const token = hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    await env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await digest(token), now() + sessionDuration, credentialVersion).run();
    return json({ username: env.ADMIN_USERNAME }, 200, { 'Set-Cookie': cookie(url, token, sessionDuration) });
  }

  const token = tokenFrom(request, url);
  const session = /^[a-f0-9]{64}$/.test(token)
    ? await env.DB.prepare('SELECT expires_at FROM sessions WHERE token_hash = ? AND expires_at > ? AND credential_version = ?').bind(await digest(token), now(), credentialVersion).first()
    : null;
  if (!session) throw new HTTPError(401, 'UNAUTHENTICATED');

  if (url.pathname === '/api/session') {
    if (request.method !== 'GET') throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
    return json({ username: env.ADMIN_USERNAME });
  }
  if (url.pathname === '/api/logout') {
    if (request.method !== 'POST') throw new HTTPError(405, 'METHOD_NOT_ALLOWED');
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': cookie(url, '', 0) });
  }
  return routeBooks(request, env, url);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    let response: Response;
    try { response = await route(request, env, ctx); }
    catch (error) {
      const code = error instanceof HTTPError ? error.code : 'UNAVAILABLE';
      response = json({ code, error: errorMessage(code, request.headers.get('Accept-Language') || 'zh-CN') },
        error instanceof HTTPError ? error.status : 503, error instanceof HTTPError ? error.headers : {});
    }
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Frame-Options', 'DENY');
    headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (new URL(request.url).pathname.startsWith('/api/')) headers.set('Cache-Control', 'no-store');
    return new Response(response.body, { status: response.status, headers });
  },
};
