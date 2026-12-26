import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";
import vm from "node:vm";

// Runs public/sw.js itself against a small fake browser: caches, a network that
// can be switched off, and the worker's events.

const ORIGIN = "https://site.example";
const SOURCE = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");

type Page = { status?: number; type?: string; html?: string; kind?: string };

class FakeResponse {
  status: number;
  type: string;
  redirected = false;
  headers: Headers;
  body: string;
  location?: string;
  constructor({ status = 200, type = "basic", html = "", kind = "text/html; charset=utf-8" }: Page = {}) {
    this.status = status;
    this.type = type;
    this.body = html;
    this.headers = new Headers({ "content-type": kind });
  }
  get ok() {
    return this.status >= 200 && this.status < 300;
  }
  clone() {
    return Object.assign(new FakeResponse(), this);
  }
  async text() {
    return this.body;
  }
  static redirect(location: string, status: number) {
    return Object.assign(new FakeResponse({ status, type: "default" }), { location });
  }
  static error() {
    return new FakeResponse({ status: 0, type: "error" });
  }
}

const address = (key: string | { url: string }) => new URL(typeof key === "string" ? key : key.url, ORIGIN).href;

class FakeCache {
  entries = new Map<string, FakeResponse>();
  async match(key: string) {
    return this.entries.get(address(key))?.clone();
  }
  async put(key: string, response: FakeResponse) {
    this.entries.set(address(key), response);
  }
  async delete(key: string | { url: string }) {
    return this.entries.delete(address(key));
  }
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
}

function browser() {
  const stores = new Map<string, FakeCache>();
  const site = new Map<string, Page>();
  const net = { on: true, asked: [] as string[], accepts: new Map<string, string | null>() };
  const caches = {
    open: async (name: string) => stores.get(name) ?? stores.set(name, new FakeCache()).get(name)!,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const fetch = async (request: string | { url: string }, options: { headers?: HeadersInit } = {}) => {
    const url = address(request);
    net.asked.push(url.replace(ORIGIN, ""));
    net.accepts.set(url.replace(ORIGIN, ""), new Headers(options.headers).get("accept"));
    if (!net.on) throw new TypeError("Failed to fetch");
    const page = site.get(url.replace(ORIGIN, "")) ?? site.get(new URL(url).pathname);
    return new FakeResponse(page ?? { status: 404 });
  };
  /** Starts the worker a build registers, and returns ways to send it events. */
  const start = (build: string) => {
    const handlers = new Map<string, (event: unknown) => void>();
    const self = {
      location: { href: `${ORIGIN}/sw.js?v=${build}`, origin: ORIGIN },
      skipped: false,
      claimed: false,
      skipWaiting() {
        this.skipped = true;
      },
      clients: { claim: async () => void (self.claimed = true) },
      addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler),
    };
    vm.runInNewContext(SOURCE, { self, caches, fetch, URL, Response: FakeResponse, Set, Promise, console });
    const send = async (type: string, fields: object = {}) => {
      const waits: Promise<unknown>[] = [];
      let answer: Promise<FakeResponse> | undefined;
      handlers.get(type)!({
        ...fields,
        waitUntil: (p: Promise<unknown>) => waits.push(p),
        respondWith: (p: Promise<FakeResponse>) => (answer = p),
      });
      const response = await answer;
      await Promise.all(waits);
      return response;
    };
    const get = (path: string, request: object = {}) =>
      send("fetch", { request: { url: address(path), method: "GET", mode: "no-cors", headers: new Headers(), ...request } });
    return {
      self,
      send,
      get,
      open: (path: string) => get(path, { mode: "navigate" }),
      install: async () => {
        await send("install");
        await send("activate");
      },
    };
  };
  const saved = (name: string) => [...(stores.get(name)?.entries.keys() ?? [])].map((url) => url.replace(ORIGIN, "")).sort();
  return { stores, site, net, start, saved };
}

describe("the service worker", () => {
  let b: ReturnType<typeof browser>;
  beforeEach(() => {
    b = browser();
    b.site.set("/offline", { html: '<script src="/_next/static/chunks/off.js"></script>' });
    b.site.set("/login", { html: "login" });
    b.site.set("/create-account", { html: "create" });
    b.site.set("/forgot-password", { html: "forgot" });
    b.site.set("/placeholder.svg", { kind: "image/svg+xml" });
    b.site.set("/_next/static/chunks/off.js", { kind: "text/javascript" });
    b.site.set("/dashboard", { html: "dashboard 1" });
    b.site.set("/genshin", { html: "genshin 1" });
  });

  it("keeps the offline page, its files and the sign-in pages when it installs, and takes over", async () => {
    const w = b.start("a");
    await w.install();
    assert.deepEqual(b.saved("gs-assets-a"), [
      "/_next/static/chunks/off.js",
      "/create-account",
      "/forgot-password",
      "/login",
      "/offline",
      "/placeholder.svg",
    ]);
    assert.ok(w.self.skipped && w.self.claimed);
  });

  it("doesn't install when the offline page can't be saved", async () => {
    b.site.set("/offline", { status: 500 });
    await assert.rejects(b.start("a").send("install"));
  });

  it("doesn't install with half its files, so the old one and its pages stay", async () => {
    const old = b.start("a");
    await old.install();
    await old.open("/genshin");
    b.site.set("/offline", { html: '<script src="/_next/static/chunks/gone.js"></script>' });
    await assert.rejects(b.start("b").send("install"));
    assert.deepEqual(b.saved("gs-pages-a"), ["/genshin"]);
  });

  it("asks the network first for a page, and opens the saved copy only offline", async () => {
    const w = b.start("a");
    await w.install();
    assert.equal((await w.open("/genshin?x=1"))?.body, "genshin 1");
    b.site.set("/genshin", { html: "genshin 2" });
    assert.equal((await w.open("/genshin"))?.body, "genshin 2");
    b.net.on = false;
    assert.equal((await w.open("/genshin?y=2"))?.body, "genshin 2");
  });

  it("sends a page that was never opened to /offline, naming it", async () => {
    const w = b.start("a");
    await w.install();
    b.net.on = false;
    const answer = await w.open("/genshin/materials?group=gems");
    assert.equal(answer?.location, "/offline?from=%2Fgenshin%2Fmaterials%3Fgroup%3Dgems");
    assert.match((await w.open("/offline"))!.body, /off\.js/);
    assert.equal((await w.open("/login"))?.body, "login");
  });

  it("never keeps the home page's redirect, an error page or a page that isn't HTML", async () => {
    const w = b.start("a");
    await w.install();
    b.site.set("/", { html: "home" });
    await w.open("/");
    assert.deepEqual(b.saved("gs-pages-a"), ["/"]);
    // Logged in: "/" now redirects, so the copy from before goes too.
    b.site.set("/", { status: 0, type: "opaqueredirect" });
    assert.equal((await w.open("/"))?.type, "opaqueredirect");
    b.site.set("/broken", { status: 500 });
    await w.open("/broken");
    b.site.set("/data", { kind: "application/json" });
    await w.open("/data");
    assert.deepEqual(b.saved("gs-pages-a"), []);
  });

  it("leads the app's start page to the saved dashboard offline", async () => {
    const w = b.start("a");
    await w.install();
    await w.open("/dashboard");
    b.net.on = false;
    assert.equal((await w.open("/"))?.location, "/dashboard");
  });

  it("answers a file from its copy and refreshes it, but never asks again for a hashed one", async () => {
    const w = b.start("a");
    await w.install();
    b.site.set("/icons/x.webp", { html: "old", kind: "image/webp" });
    await w.get("/icons/x.webp");
    b.site.set("/icons/x.webp", { html: "new", kind: "image/webp" });
    assert.equal((await w.get("/icons/x.webp"))?.body, "old");
    assert.equal((await w.get("/icons/x.webp"))?.body, "new");
    b.net.asked = [];
    // Checked once already since the worker started.
    await w.get("/icons/x.webp");
    await w.get("/_next/static/chunks/off.js");
    assert.deepEqual(b.net.asked, []);
  });

  it("keeps an icon served from its own address, and shows it offline", async () => {
    const w = b.start("a");
    await w.install();
    b.site.set("/material-icons/mora.webp", { html: "mora", kind: "image/webp" });
    await w.send("message", { data: { type: "save-page", path: "/genshin", assets: [`${ORIGIN}/material-icons/mora.webp`] } });
    b.net.on = false;
    assert.equal((await w.get("/material-icons/mora.webp"))?.body, "mora");
  });

  it("shows the placeholder for a picture that was never saved", async () => {
    const w = b.start("a");
    await w.install();
    b.site.set("/placeholder.svg", { html: "stand-in", kind: "image/svg+xml" });
    await w.get("/placeholder.svg");
    b.net.on = false;
    assert.equal((await w.get("/_next/image?url=%2Fnew.png&w=96&q=75"))?.body, "stand-in");
    await assert.rejects(w.get("/_next/static/chunks/new.js"));
  });

  it("leaves the API, page data, other sites and anything but GET alone", async () => {
    const w = b.start("a");
    assert.equal(await w.get("/api/auth/username-login"), undefined);
    assert.equal(await w.open("/api/x"), undefined);
    assert.equal(await w.get("/genshin?_rsc=abc"), undefined);
    assert.equal(await w.get("https://firestore.googleapis.com/x.png"), undefined);
    assert.equal(await w.get("/manifest.webmanifest", { method: "HEAD" }), undefined);
  });

  it("treats a public profile whose name looks like a file as a page", async () => {
    const w = b.start("a");
    await w.install();
    const assets = b.saved("gs-assets-a");
    b.site.set("/u/alice.png", { html: "profile" });
    assert.equal(await w.get("/u/alice.png"), undefined);
    assert.equal(await w.get("/u/alice.png?_rsc=abc"), undefined);
    await w.send("message", { data: { type: "save-page", path: "/genshin", assets: [`${ORIGIN}/u/alice.png`] } });
    assert.deepEqual(b.saved("gs-assets-a"), assets);
    assert.equal((await w.open("/u/alice.png"))?.body, "profile");
    assert.deepEqual(b.saved("gs-pages-a"), ["/genshin", "/u/alice.png"]);
  });

  it("leaves page data alone under any address, by its query or its header", async () => {
    const w = b.start("a");
    assert.equal(await w.get("/icons/x.webp?_rsc=abc"), undefined);
    assert.equal(await w.get("/icons/x.webp", { headers: new Headers({ RSC: "1" }) }), undefined);
  });

  it("passes on, but never keeps, a page or page data answered under a file's address", async () => {
    const w = b.start("a");
    await w.install();
    const assets = b.saved("gs-assets-a");
    b.site.set("/icons/x.webp", { html: "a page" });
    b.site.set("/icons/y.webp", { html: "data", kind: "text/x-component" });
    assert.equal((await w.get("/icons/x.webp"))?.body, "a page");
    await w.get("/icons/y.webp");
    await w.send("message", { data: { type: "save-page", path: "/genshin", assets: [`${ORIGIN}/icons/x.webp`] } });
    assert.deepEqual(b.saved("gs-assets-a"), assets);
  });

  it("keeps a page and its files when the page asks, and nothing from elsewhere", async () => {
    const w = b.start("a");
    await w.install();
    b.site.set("/_next/static/chunks/g.js", { kind: "text/javascript" });
    await w.send("message", {
      data: {
        type: "save-page",
        path: "/genshin",
        assets: [`${ORIGIN}/_next/static/chunks/g.js`, `${ORIGIN}/api/x`, "https://other.example/a.png"],
      },
    });
    assert.deepEqual(b.saved("gs-pages-a"), ["/genshin"]);
    assert.ok(b.saved("gs-assets-a").includes("/_next/static/chunks/g.js"));
    await w.send("message", { data: { type: "save-page", path: "https://other.example/x" } });
    await w.send("message", { data: { type: "save-page", path: "/api/x" } });
    await w.send("message", { data: null });
    assert.deepEqual(b.saved("gs-pages-a"), ["/genshin"]);
  });

  it("asks for a page's pictures as WebP, so see-through ones stay see-through", async () => {
    const w = b.start("a");
    await w.install();
    const picture = "/_next/image?url=%2Fcharacter-portraits%2FXilonen_Icon.png&w=96&q=75";
    b.site.set("/_next/image", { kind: "image/webp" });
    await w.send("message", { data: { type: "save-page", path: "/genshin", assets: [ORIGIN + picture] } });
    assert.ok(b.saved("gs-assets-a").includes(picture));
    assert.match(b.net.accepts.get(picture) ?? "", /image\/webp/);
  });

  it("replaces everything an older build kept, and leaves other caches alone", async () => {
    const old = b.start("a");
    await old.install();
    await old.open("/genshin");
    b.stores.set("someone-elses", new FakeCache());
    b.site.set("/genshin", { html: "genshin new build" });
    const next = b.start("b");
    await next.install();
    assert.deepEqual([...b.stores.keys()].sort(), ["gs-assets-b", "someone-elses"]);
    await next.open("/genshin");
    b.net.on = false;
    assert.equal((await next.open("/genshin"))?.body, "genshin new build");
  });

  it("drops the oldest images past the limit, never scripts or the pages it always keeps", async () => {
    const w = b.start("a");
    await w.install();
    const cache = b.stores.get("gs-assets-a")!;
    for (let i = 0; i < 1600; i++) await cache.put(`/icons/${i}.webp`, new FakeResponse({ kind: "image/webp" }));
    await w.send("message", { data: { type: "save-page", path: "/genshin" } });
    const kept = b.saved("gs-assets-a");
    assert.equal(kept.length, 1500);
    assert.ok(!kept.includes("/icons/0.webp") && kept.includes("/icons/1599.webp"));
    assert.ok(kept.includes("/offline") && kept.includes("/login") && kept.includes("/_next/static/chunks/off.js"));
  });
});
