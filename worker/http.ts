import type { ErrorCode } from "../shared/errors";

export const encoder = new TextEncoder();
export const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(n => n.toString(16).padStart(2, '0')).join('');
export const digest = async (text: string) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
export const now = () => Math.floor(Date.now() / 1000);
export const json = (data: unknown, status = 200, headers: HeadersInit = {}) => Response.json(data, { status, headers });
const cookieName = (url: URL) => url.protocol === 'https:' ? '__Host-cf-inkwell' : 'cf-inkwell-local';
export const cookie = (url: URL, token: string, age: number) => `${cookieName(url)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;
export const tokenFrom = (request: Request, url: URL) => request.headers.get('Cookie')?.split(';').map(p => p.trim()).find(p => p.startsWith(`${cookieName(url)}=`))?.split('=')[1] || '';

export class HTTPError extends Error {
  constructor(public status: number, public code: ErrorCode, public headers: HeadersInit = {}) { super(code); }
}

export async function readJSON(request: Request, limit: number): Promise<any> {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new HTTPError(415, 'JSON_REQUIRED');
  const reader = request.body?.getReader();
  if (!reader) throw new HTTPError(400, 'EMPTY_REQUEST');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    size += result.value.length;
    if (size > limit) { await reader.cancel(); throw new HTTPError(413, 'REQUEST_TOO_LARGE'); }
    chunks.push(result.value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new HTTPError(400, 'INVALID_JSON'); }
}

export const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
export const byteSize = (text: string) => encoder.encode(text).length;
export const countWords = (text: string) => text.replace(/\s+/g, '').length;
const pad = (n: number) => String(n).padStart(2, '0');
export function formatTime(epoch: number) {
  const d = new Date(epoch * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
export function progressOf(wordCount: number, targetWords: number | null) {
  const target = targetWords && targetWords > 0 ? targetWords : 25000;
  return `${Math.min(100, Math.max(1, Math.round((wordCount / target) * 100)))}%`;
}

export function parseId(value: string | undefined): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HTTPError(404, 'NOT_FOUND');
  return id;
}
