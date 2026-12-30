// One question to a shop's API. What went wrong is told by a word of our own: what the other side wrote may hold a key, and is never passed on.
export class Failed extends Error {
  /** `why`: a word of SAID. `code`: the shop's own number or name of it, only where it is nothing but that. */
  constructor(why, code) {
    super(why);
    this.why = why;
    this.code = /^(\d{1,6}|[A-Za-z]{3,40})$/.test(String(code ?? "")) ? String(code) : undefined;
  }
}
/** In bytes; and how long one answer may take. */
export const LIMITS = { bytes: 3 * 1024 * 1024, ms: 20_000, rows: 50 };

/** The JSON of one answer. `again`: after a silence or a fault on their side it is asked once more. */
export async function post(address, headers, body, { ms = LIMITS.ms, rest = 5000, again = true } = {}) {
  try {
    return await once(address, headers, body, ms);
  } catch (e) {
    if (!again || !(e instanceof Failed) || !["silent", "server"].includes(e.why)) throw e;
    await new Promise((r) => setTimeout(r, rest));
    return once(address, headers, body, ms);
  }
}
async function once(address, headers, body, ms) {
  let answer;
  const signal = AbortSignal.timeout(ms);
  try {
    answer = await fetch(address, { method: "POST", headers, body, signal, redirect: "error" });
  } catch {
    throw new Failed("silent");
  }
  const parts = [];
  let size = 0;
  try {
    for await (const part of answer.body ?? []) {
      size += part.length;
      if (size > LIMITS.bytes) break;
      parts.push(part);
    }
  } catch {
    throw new Failed("silent");
  }
  if (size > LIMITS.bytes) throw new Failed("flood");
  if (answer.status === 401 || answer.status === 403) throw new Failed("key", answer.status);
  if (answer.status === 429) throw new Failed("busy", 429);
  if (answer.status >= 500) throw new Failed("server", answer.status);
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new Failed("odd", answer.status);
  }
}

/** A number of theirs: 4.9, "4.9", "95.1%"; undefined where it is none. */
export const number = (v) => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d{1,15}(\.\d{1,6})?%?$/.test(v.trim()) ? parseFloat(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
/** An id of theirs, as text. */
export const id = (v) => ((typeof v === "number" ? Number.isSafeInteger(v) && v > 0 : typeof v === "string" && /^[1-9]\d{0,18}$/.test(v)) ? String(v) : undefined);
const isOffer = (o) => typeof o.name === "string" && o.rating !== undefined && o.sales !== undefined && o.low !== undefined;
/**
 * Their rows as offers. A row that says too little is left out; where most of them do, the API is not what it was, and nothing of
 * it counts.
 */
export function rows(list, read, right = isOffer) {
  if (!Array.isArray(list)) throw new Failed("odd");
  if (list.length > LIMITS.rows) throw new Failed("flood");
  const all = list.map((r) => (r && typeof r === "object" ? read(r) : undefined)).filter((o) => o?.item && right(o));
  if (all.length * 2 < list.length) throw new Failed("odd");
  return all;
}
