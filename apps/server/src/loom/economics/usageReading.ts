/**
 * Pure half of `subscription_usage` (`plans/subscription-usage-forecast/plan.mdx` §1-3): the change
 * rule for stored weekly readings, the pooled figure at a moment, the comparison with the same
 * moment in earlier weeks, and the text an agent reads. Shared by the service, the as-of script
 * and the wording eval's fixed readings.
 */

export const WEEK_MS = 7 * 24 * 60 * 60_000;
const PAST_WEEKS = 12;
const RESET_TOLERANCE_MS = 5 * 60_000;

/** The weekly windows stored and shown, with their labels (only these two: see the plan's ruling). */
export const WEEKLY_WINDOWS = [
  { windowId: "seven_day", label: "Weekly" },
  { windowId: "seven_day_fable", label: "Fable weekly" },
] as const;

export interface WindowReading {
  readonly account: string;
  readonly windowId: string;
  /** Epoch ms. */
  readonly observedAt: number;
  readonly usedPercent: number;
  readonly resetsAt: number | null;
}

export interface WeeklyStanding {
  readonly windowId: string;
  readonly label: string;
  readonly usedPercent: number;
  /** Earliest and latest next reset across the accounts; null when no account has one. */
  readonly resets: readonly [number, number] | null;
  /** The pooled figure one week back, two weeks back, ... newest first; counted weeks only. */
  readonly pastWeeks: ReadonlyArray<number>;
}

export interface UsageStanding {
  readonly at: number;
  readonly timeZone: string;
  readonly accounts: ReadonlyArray<string>;
  /** Live only. Null when no account's 5-hour window was read. */
  readonly fiveHour: {
    readonly usedPercent: number;
    readonly accountsRead: number;
    readonly resets: ReadonlyArray<number>;
  } | null;
  readonly weekly: ReadonlyArray<WeeklyStanding>;
  /** Set when the script-usage record has priced calls for the thread. */
  readonly scripts?: { readonly costUsd: number; readonly since: number };
}

export const roundToMinute = (ms: number) => Math.round(ms / 60_000) * 60_000;

/** A row is worth storing when the rounded percent changed or the reset moved by over 5 minutes. */
export const isNewReading = (last: WindowReading | undefined, next: WindowReading) =>
  last === undefined ||
  last.usedPercent !== next.usedPercent ||
  (last.resetsAt === null) !== (next.resetsAt === null) ||
  Math.abs((last.resetsAt ?? 0) - (next.resetsAt ?? 0)) > RESET_TOLERANCE_MS;

/** An account's figure at `at` from its last row at or before it: zero once that row's reset passed. */
const figureAt = (row: WindowReading | undefined, at: number) =>
  row === undefined ? undefined : row.resetsAt !== null && row.resetsAt <= at ? 0 : row.usedPercent;

const mean = (values: ReadonlyArray<number>) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** The stored reset, moved on by whole weeks until it is after `at`. */
const nextReset = (resetsAt: number, at: number) =>
  resetsAt > at ? resetsAt : resetsAt + Math.ceil((at - resetsAt + 1) / WEEK_MS) * WEEK_MS;

/** Section 3: each window's pooled figure now and at the same point in up to twelve earlier weeks. */
export const weeklyStanding = (
  lastAtOrBefore: (account: string, windowId: string, at: number) => WindowReading | undefined,
  accounts: ReadonlyArray<string>,
  windows: ReadonlyArray<{ readonly windowId: string; readonly label: string }>,
  at: number,
): ReadonlyArray<WeeklyStanding> =>
  windows.flatMap(({ windowId, label }) => {
    const pooled = (moment: number) => {
      const figures = accounts.flatMap((account) => {
        const figure = figureAt(lastAtOrBefore(account, windowId, moment), moment);
        return figure === undefined ? [] : [figure];
      });
      return figures.length === 0 ? undefined : mean(figures);
    };
    const usedPercent = pooled(at);
    if (usedPercent === undefined) return [];
    const resets = accounts.flatMap((account) => {
      const resetsAt = lastAtOrBefore(account, windowId, at)?.resetsAt;
      return resetsAt == null ? [] : [nextReset(resetsAt, at)];
    });
    return [
      {
        windowId,
        label,
        usedPercent,
        resets: resets.length === 0 ? null : [Math.min(...resets), Math.max(...resets)],
        pastWeeks: Array.from({ length: PAST_WEEKS }, (_, index) =>
          pooled(at - (index + 1) * WEEK_MS),
        ).filter((figure) => figure !== undefined),
      },
    ];
  });

/** The median; of an even count, the mean of the middle two. */
const median = (values: ReadonlyArray<number>) => {
  const sorted = values.toSorted((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

const percent = (value: number) => `${Math.round(value)}%`;

const pastWeeksText = (weeks: ReadonlyArray<number>) => {
  const sorted = weeks.toSorted((left, right) => left - right);
  if (sorted.length === 0) return "none recorded yet";
  if (sorted.length === 1) return `${percent(sorted[0]!)} (1 week)`;
  if (sorted.length === 2) return `${percent(sorted[0]!)} and ${percent(sorted[1]!)} (2 weeks)`;
  return `${percent(sorted[0]!)} to ${percent(sorted.at(-1)!)}, middle ${percent(median(sorted))} (${sorted.length} weeks)`;
};

const fieldsAt = (at: number, timeZone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  return {
    weekday: parts.weekday!,
    date: `${parts.day} ${parts.month}`,
    day: `${parts.year}-${parts.month}-${parts.day}`,
    clock: `${hour % 12 || 12}${minute === 0 ? "" : `:${String(minute).padStart(2, "0")}`} ${hour < 12 ? "am" : "pm"}`,
  };
};

/** `Thu 3 Dec 11:09 am`. */
const dateTime = (at: number, timeZone: string) => {
  const fields = fieldsAt(at, timeZone);
  return `${fields.weekday} ${fields.date} ${fields.clock}`;
};

/** A span of reset times as seen from `now`: `2 pm to 3:30 pm today`, `10 pm today to Wed 12 am`. */
const resetSpan = (earliest: number, latest: number, now: number, timeZone: string) => {
  const today = fieldsAt(now, timeZone);
  const when = (at: number, todaySuffix: boolean) => {
    const fields = fieldsAt(at, timeZone);
    if (fields.day === today.day) return todaySuffix ? `${fields.clock} today` : fields.clock;
    return `${fields.weekday === today.weekday ? "next " : ""}${fields.weekday} ${fields.clock}`;
  };
  const [first, last] = [when(earliest, true), when(latest, true)];
  if (first === last) return first;
  const bothToday =
    fieldsAt(earliest, timeZone).day === today.day && fieldsAt(latest, timeZone).day === today.day;
  return bothToday ? `${when(earliest, false)} to ${last}` : `${first} to ${last}`;
};

/** Two significant figures: `370`, `1,200`, `3.7`. */
const dollars = (value: number) => Number(value.toPrecision(2)).toLocaleString("en-AU");

/** The text `subscription_usage` returns; null standing is a server that reads no proxy pool. */
export const renderReading = (standing: UsageStanding | null): string => {
  if (standing === null) {
    return "This server reads no pooled Claude accounts, so there is no usage reading to give.";
  }
  const { at, timeZone, accounts, fiveHour } = standing;
  const span = (resets: ReadonlyArray<number>) =>
    resets.length === 0
      ? "no window running"
      : resetSpan(Math.min(...resets), Math.max(...resets), at, timeZone);
  const rows: ReadonlyArray<readonly [string, string, string, string]> = [
    ["", "used", "same weekday and time in past weeks", "resets"],
    fiveHour === null
      ? ["5-hour", "", "not read in the last 30 minutes", ""]
      : [
          "5-hour",
          percent(fiveHour.usedPercent),
          "not compared (a window lasts 5 hours)",
          span(fiveHour.resets),
        ],
    ...standing.weekly.map(
      (window) =>
        [
          window.label,
          percent(window.usedPercent),
          pastWeeksText(window.pastWeeks),
          span(window.resets ?? []),
        ] as const,
    ),
  ];
  const middleWidth = Math.max(...rows.map((row) => row[2].length));
  const table = rows.map(([label, used, past, resets]) =>
    `  ${label.padEnd(12)}${used.padStart(6)}   ${resets ? `${past.padEnd(middleWidth)}  ${resets}` : past}`.trimEnd(),
  );
  const count = `${accounts.length} Claude account${accounts.length === 1 ? "" : "s"}`;
  return [
    `${count} shared by this server's agents, ${dateTime(at, timeZone)} (${timeZone}). Used is the mean across the accounts.`,
    "",
    ...table,
    ...(fiveHour !== null && fiveHour.accountsRead < accounts.length
      ? [`5-hour figures cover ${fiveHour.accountsRead} of the ${accounts.length} accounts.`]
      : []),
    ...(standing.scripts && standing.scripts.costUsd > 0
      ? [
          "",
          `Scripts run from this thread have drawn about $${dollars(standing.scripts.costUsd)} at pi's prices since ${dateTime(standing.scripts.since, timeZone)}.`,
        ]
      : []),
  ].join("\n");
};
