// The memory in front of the public profile page's server read
// (src/lib/publicProfileMeta.ts), kept apart so it can be tested without Firestore.
import { MemoryWindows } from "./rateWindow.ts";

const HOUR = 60 * 60 * 1000;

/**
 * Remembers each answer (a name, or null for "no such profile") for `ttlMs`,
 * shares one read between requests that arrive together, and makes at most
 * `maxPerHour` reads. Past that the answer is null rather than an old name, which
 * may belong to a profile switched off since. Kept in
 * this server instance's memory, so each instance has its own.
 */
export class TitleCache {
  private readonly entries = new Map<string, { answer: Promise<string | null>; until: number }>();
  private readonly reads = new MemoryWindows();
  private readonly ttlMs: number;
  private readonly maxPerHour: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 60_000, maxPerHour = 300, maxEntries = 500) {
    this.ttlMs = ttlMs;
    this.maxPerHour = maxPerHour;
    this.maxEntries = maxEntries;
  }

  /** The answer for `key`, from memory or `read`. A read that fails gives null and isn't remembered. */
  async get(key: string, now: number, read: () => Promise<string | null>): Promise<string | null> {
    const known = this.entries.get(key);
    if (known && known.until > now) return known.answer;
    if (!this.reads.take("reads", now, this.maxPerHour, HOUR)) return null;
    // Out and in again, so the entries stay in the order they were read.
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) this.entries.delete(this.entries.keys().next().value!);
    const entry = {
      answer: read().catch(() => {
        if (this.entries.get(key) === entry) this.entries.delete(key);
        return null;
      }),
      until: now + this.ttlMs,
    };
    this.entries.set(key, entry);
    return entry.answer;
  }

  get size() {
    return this.entries.size;
  }
}
