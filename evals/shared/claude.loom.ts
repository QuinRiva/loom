// How Loom's Claude evals reach the model, and the usage notice a run prints at each end. Every call
// carries the launching thread in its caller name (plans/script-usage-attribution/plan.mdx §1), so a
// new eval built on `claudeProxy` and `postMessages` is counted against its thread without trying.
// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-date
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";
import { PI_DEFAULT_MODEL } from "@t3tools/contracts";
import { scriptUsageTag } from "@t3tools/shared/scriptUsageTag";
import * as Effect from "effect/Effect";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import { HttpClient, HttpClientRequest } from "effect/http";

import { piCostUsd, type PiTokenCounts } from "../../apps/server/src/loom/economics/piPrices.ts";
import { proxyConfig } from "./proxy.ts";

const LOCAL_KEY = NodePath.join(NodeOS.homedir(), "cli-proxy/.apikey");
const PROXY_LOG = NodePath.join(NodeOS.homedir(), "cli-proxy/routing/router.sqlite");

const poolModel = <Id extends string>(slug: `cliproxy/${Id}`) =>
  slug.slice("cliproxy/".length) as Id;
/** What Loom's pi threads run on, so a model rollover moves the evals with it. */
export const DEFAULT_MODEL = poolModel(PI_DEFAULT_MODEL);

export interface ClaudeProxy {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  /** Tokens this run has drawn, per model, added to by `postMessages`. */
  readonly drawn: Map<string, PiTokenCounts>;
}

/**
 * Loom's own Claude pool (pi's `cliproxy` provider) where its key exists, so the model is reached as
 * Carl's sessions reach it; otherwise the `vibeproxy` route. The caller name names the script and,
 * from an agent's shell, the thread that launched it.
 */
export const claudeProxy = (script: string): ClaudeProxy => {
  const route = NodeFS.existsSync(LOCAL_KEY)
    ? {
        url: "http://localhost:8317/v1",
        headers: { Authorization: `Bearer ${NodeFS.readFileSync(LOCAL_KEY, "utf8").trim()}` },
      }
    : proxyConfig();
  return {
    url: route.url,
    headers: {
      ...route.headers,
      "User-Agent": scriptUsageTag(script, process.env.T3CODE_THREAD_ID),
    },
    drawn: new Map(),
  };
};

export const MessagePart = Schema.Struct({
  type: Schema.String,
  text: Schema.optional(Schema.String),
  thinking: Schema.optional(Schema.String),
  signature: Schema.optional(Schema.String),
  data: Schema.optional(Schema.String),
  id: Schema.optional(Schema.String),
  name: Schema.optional(Schema.String),
  input: Schema.optional(Schema.Unknown),
});
const Count = Schema.optional(Schema.NullOr(Schema.Number));
const decodeResponse = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      content: Schema.Array(MessagePart),
      stop_reason: Schema.optional(Schema.NullOr(Schema.String)),
      // Input arrives split three ways: uncached, written to the cache, read from it.
      usage: Schema.Struct({
        input_tokens: Schema.Number,
        cache_creation_input_tokens: Count,
        cache_read_input_tokens: Count,
        cache_creation: Schema.optional(
          Schema.NullOr(Schema.Struct({ ephemeral_1h_input_tokens: Count })),
        ),
        output_tokens: Schema.Number,
      }),
    }),
  ),
);

/** One Messages API call: four retries, a non-200 dies, and its tokens go to the run's tally. */
export const postMessages = Effect.fn("evals.postMessages")(function* (
  proxy: ClaudeProxy,
  body: { readonly model: string } & Readonly<Record<string, unknown>>,
) {
  const client = (yield* HttpClient.HttpClient).pipe(
    HttpClient.retryTransient({
      retryOn: "errors-and-responses",
      schedule: Schedule.exponential("2 seconds"),
      times: 4,
    }),
  );
  const response = yield* HttpClientRequest.post(`${proxy.url}/messages`).pipe(
    HttpClientRequest.setHeaders({ ...proxy.headers, "anthropic-version": "2023-06-01" }),
    HttpClientRequest.bodyJson(body),
    Effect.flatMap(client.execute),
  );
  const text = yield* response.text;
  if (response.status !== 200)
    return yield* Effect.die(new Error(`Model API ${response.status}: ${text}`));
  const decoded = decodeResponse(text);
  const { usage } = decoded;
  const so = proxy.drawn.get(body.model);
  proxy.drawn.set(body.model, {
    input: (so?.input ?? 0) + usage.input_tokens,
    output: (so?.output ?? 0) + usage.output_tokens,
    cacheRead: (so?.cacheRead ?? 0) + (usage.cache_read_input_tokens ?? 0),
    cacheWrite: (so?.cacheWrite ?? 0) + (usage.cache_creation_input_tokens ?? 0),
    cacheWrite1h: (so?.cacheWrite1h ?? 0) + (usage.cache_creation?.ephemeral_1h_input_tokens ?? 0),
  });
  return decoded;
});

// ── The usage notice: readings, never advice (plans/script-usage-attribution/intent.mdx).

/** Dollars at pi's prices per 1% of one account's 5-hour window, measured from the proxy log on 3 Dec. */
const DOLLARS_PER_PERCENT = { fable: 1.25, other: 2.35 };
/** The end notice repeats the accounts' readings; false prints the run's draw alone. */
const END_NOTICE_READINGS = true;

/** What a run is expected to draw, per model, in dollars at pi's prices. */
export type Expected = ReadonlyMap<string, number>;

/** A prompt's tokens, estimated from its characters. */
export const tokensOf = (characters: number) => characters / 3.5;

/**
 * One case's expected draw: one write of its prompt, then per sample `reads` reads of it from the
 * cache and `output` tokens out.
 */
export const expectedUsd = (
  model: string,
  prompt: number,
  samples: number,
  perSample: { readonly reads: number; readonly output: number },
) =>
  piCostUsd(model, {
    input: 0,
    cacheWrite: prompt,
    cacheWrite1h: 0,
    cacheRead: prompt * perSample.reads * samples,
    output: perSample.output * samples,
  }) ?? 0;

/** Adds one case's expected draw to a run's. */
export const addExpected = (expected: Map<string, number>, model: string, usd: number) =>
  expected.set(model, (expected.get(model) ?? 0) + usd);

export const drawnUsd = (proxy: ClaudeProxy) =>
  [...proxy.drawn].reduce((sum, [model, tokens]) => sum + (piCostUsd(model, tokens) ?? 0), 0);

export interface AccountWindow {
  readonly label: string;
  /** Mean fraction used across the accounts. */
  readonly used: number;
  /** Earliest and latest reset still ahead, epoch seconds; null when none is known. */
  readonly resets: readonly [number, number] | null;
}
export interface Accounts {
  readonly count: number;
  readonly windows: ReadonlyArray<AccountWindow>;
}

const BUCKETS = [
  ["5h", "5-hour"],
  ["7d", "Weekly"],
  ["7d_oi", "Fable weekly"],
] as const;

/**
 * The accounts' latest readings from the proxy's `quota` table, read-only: per window the mean
 * across accounts, a reading whose reset has passed counting as 0. Null where there is no log.
 */
export const readAccounts = (path = PROXY_LOG, now = Date.now() / 1000): Accounts | null => {
  if (!NodeFS.existsSync(path)) return null;
  let rows: ReadonlyArray<{ seat: string; bucket: string; util: number; reset: number | null }>;
  try {
    const db = new NodeSqlite.DatabaseSync(path, { readOnly: true });
    // SQLite returns the bare columns of the row holding max(ts).
    rows = db
      .prepare(
        "SELECT seat, bucket, util, reset, max(ts) FROM quota WHERE ts > ? AND util IS NOT NULL GROUP BY seat, bucket",
      )
      .all(now - 7 * 86400) as never;
    db.close();
  } catch {
    return null;
  }
  const count = new Set(rows.map((row) => row.seat)).size;
  if (count === 0) return null;
  return {
    count,
    windows: BUCKETS.map(([bucket, label]) => {
      const own = rows.filter((row) => row.bucket === bucket);
      const ahead = own.flatMap((row) =>
        row.reset !== null && row.reset > now ? [row.reset] : [],
      );
      return {
        label,
        used:
          own.reduce(
            (sum, row) => sum + (row.reset !== null && row.reset <= now ? 0 : row.util),
            0,
          ) / Math.max(own.length, 1),
        resets: ahead.length ? [Math.min(...ahead), Math.max(...ahead)] : null,
      };
    }),
  };
};

const dollars = (usd: number) => (usd >= 10 ? `$${Math.round(usd)}` : `$${usd.toFixed(2)}`);
const clock = (at: Date) =>
  `${at.getHours() % 12 || 12}${at.getMinutes() ? `:${String(at.getMinutes()).padStart(2, "0")}` : ""} ${at.getHours() < 12 ? "am" : "pm"}`;
const resetRange = ([from, to]: readonly [number, number], now: Date) => {
  // A reset read from a probe lands a fraction of a second either side of the minute.
  const minute = (at: number) => new Date(Math.round(at / 60) * 60000);
  const [a, b] = [minute(from), minute(to)];
  const today = (at: Date) => at.toDateString() === now.toDateString();
  const when = (at: Date) =>
    today(at)
      ? `${clock(at)} today`
      : `${at.toLocaleDateString("en-AU", { weekday: "short" })} ${clock(at)}`;
  if (clock(a) === clock(b) && a.toDateString() === b.toDateString()) return when(a);
  return today(a) && today(b) ? `${clock(a)} to ${clock(b)} today` : `${when(a)} to ${when(b)}`;
};
const accountLines = (accounts: Accounts, now: Date) => [
  `The ${accounts.count === 5 ? "five" : accounts.count} accounts now:`,
  ...accounts.windows.map((window) =>
    `  ${window.label.padEnd(14)}${`${Math.round(window.used * 100)}% used`.padEnd(11)}${window.resets ? `reset ${resetRange(window.resets, now)}` : ""}`.trimEnd(),
  ),
];

/**
 * The notice a run prints before its first call (no `drawn`) and when it ends (with it): what the
 * run is expected to draw and where the accounts stand.
 */
export const usageNotice = (
  run: { readonly expected: Expected; readonly drawn?: number },
  accounts: Accounts | null,
  now = new Date(),
) => {
  const expected = [...run.expected.values()].reduce((sum, usd) => sum + usd, 0);
  // expectedUsd and drawnUsd count a model pi cannot price as $0; say so rather than show the zero.
  const unpriced = [...run.expected.keys()].filter(
    (model) =>
      piCostUsd(model, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cacheWrite1h: 0 }) ===
      null,
  );
  const unpricedLine = unpriced.length
    ? [`pi has no price for ${unpriced.join(", ")}, so its calls are not in these dollars.`]
    : [];
  const share =
    accounts &&
    [...run.expected].reduce(
      (sum, [model, usd]) =>
        sum + usd / DOLLARS_PER_PERCENT[model.includes("fable") ? "fable" : "other"],
      0,
    ) / accounts.count;
  const lines =
    run.drawn === undefined
      ? [
          `This run: about ${dollars(expected)} expected at pi's prices${share === null ? "" : `, ${share < 1 ? "under 1%" : `about ${Math.round(share)}%`} of the ${accounts!.count === 5 ? "five" : accounts!.count} accounts' 5-hour windows`}.`,
          ...unpricedLine,
          ...(accounts ? accountLines(accounts, now) : []),
        ]
      : [
          `This run drew ${dollars(run.drawn)} at pi's prices (about ${dollars(expected)} was expected).`,
          ...unpricedLine,
          ...(accounts && END_NOTICE_READINGS ? accountLines(accounts, now) : []),
        ];
  return lines.map((line) => `[usage] ${line}\n`).join("");
};
