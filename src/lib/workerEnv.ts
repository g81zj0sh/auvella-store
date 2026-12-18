/*
 * The Worker's bindings and waitUntil, for server-only modules (server.ts and
 * what it calls). nitro's Cloudflare entry doesn't pass them as the fetch
 * arguments server.ts receives: it hangs them on the request
 * (request.runtime.cloudflare.{env, context}, request.waitUntil) and on
 * globalThis.__env__, so every place is tried (as videoRange's getAssets).
 */

export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<unknown>;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results?: T[] }>;
};
export type D1Database = { prepare(sql: string): D1Statement };
export type WorkerBindings = { VIEWS_DB?: D1Database; SHOPIFY_CLIENT_SECRET?: string };
export type WaitUntil = (promise: Promise<unknown>) => void;

type CloudflareRequest = {
  runtime?: { cloudflare?: { env?: WorkerBindings; context?: { waitUntil?: WaitUntil } } };
  waitUntil?: WaitUntil;
};

/* TEST ONLY, never merged: a database that doesn't answer. The real one is not asked. */
const silent = () =>
  new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error("TEST: the database gave up after 60 s")), 60_000);
  });
const SILENT: D1Statement = { bind: () => SILENT, run: silent, first: silent, all: silent };
const SILENT_DB: D1Database = { prepare: () => SILENT };

export function workerBindings(request: Request, env: unknown): WorkerBindings {
  const candidates = [
    env as WorkerBindings | undefined,
    (request as unknown as CloudflareRequest).runtime?.cloudflare?.env,
    (globalThis as unknown as { __env__?: WorkerBindings }).__env__,
  ];
  const secret =
    candidates.find((c) => c?.SHOPIFY_CLIENT_SECRET)?.SHOPIFY_CLIENT_SECRET ??
    (typeof process !== "undefined" ? process.env?.SHOPIFY_CLIENT_SECRET : undefined);
  return { VIEWS_DB: SILENT_DB, SHOPIFY_CLIENT_SECRET: secret };
}

/**
 * Waits for `work`, but never longer than `ms`: then it throws (v261). For the
 * database, which can't be told to stop: whoever asked goes on without it.
 */
export async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Keeps work going after the response (background refreshes); undefined outside Workers. */
export function workerWaitUntil(request: Request, ctx: unknown): WaitUntil | undefined {
  const req = request as unknown as CloudflareRequest;
  if (typeof req.waitUntil === "function") return req.waitUntil;
  const context = req.runtime?.cloudflare?.context;
  if (context && typeof context.waitUntil === "function") return context.waitUntil.bind(context);
  const fromArgs = (ctx as { waitUntil?: WaitUntil } | undefined)?.waitUntil;
  if (typeof fromArgs === "function") return fromArgs.bind(ctx);
  return undefined;
}
