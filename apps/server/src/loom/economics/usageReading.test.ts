import { describe, expect, it } from "vite-plus/test";

import {
  renderReading,
  type UsageStanding,
  WEEK_MS,
  WEEKLY_WINDOWS,
  weeklyStanding,
  type WindowReading,
} from "./usageReading.ts";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

describe("weeklyStanding", () => {
  it("zeroes a passed reset, leaves out accounts and weeks with no row, and takes an even median as the middle two's mean", () => {
    const at = Date.parse("2026-12-03T11:09:00+11:00");
    const rows: ReadonlyArray<WindowReading> = [
      // Two weeks back the reset had passed, so that week reads 0.
      {
        account: "a",
        windowId: "seven_day",
        observedAt: at - 2 * WEEK_MS - HOUR,
        usedPercent: 30,
        resetsAt: at - 2 * WEEK_MS - HOUR / 2,
      },
      {
        account: "a",
        windowId: "seven_day",
        observedAt: at - WEEK_MS - HOUR,
        usedPercent: 50,
        resetsAt: at + HOUR,
      },
      {
        account: "a",
        windowId: "seven_day",
        observedAt: at - HOUR,
        usedPercent: 70,
        resetsAt: at + 2 * DAY,
      },
      // b has no row a week back, so that week is a's alone.
      {
        account: "b",
        windowId: "seven_day",
        observedAt: at - HOUR,
        usedPercent: 20,
        resetsAt: at + 3 * DAY,
      },
    ];
    const lastAtOrBefore = (account: string, windowId: string, moment: number) =>
      rows.findLast(
        (row) => row.account === account && row.windowId === windowId && row.observedAt <= moment,
      );
    const [weekly, ...rest] = weeklyStanding(lastAtOrBefore, ["a", "b"], WEEKLY_WINDOWS, at);
    // No Fable row at all: the window is not shown.
    expect(rest).toEqual([]);
    // Three weeks back predates every row, so it does not count.
    expect(weekly).toEqual({
      windowId: "seven_day",
      label: "Weekly",
      usedPercent: 45,
      resets: [at + 2 * DAY, at + 3 * DAY],
      pastWeeks: [50, 0],
    });
    expect(
      renderReading({
        at,
        timeZone: "UTC",
        accounts: ["a", "b"],
        fiveHour: null,
        weekly: [weekly!],
      }),
    ).toContain("0% and 50% (2 weeks)");
    const median = renderReading({
      at,
      timeZone: "UTC",
      accounts: ["a"],
      fiveHour: null,
      weekly: [{ ...weekly!, pastWeeks: [10, 40, 20, 90] }],
    });
    expect(median).toContain("10% to 90%, middle 30% (4 weeks)");
  });
});

describe("renderReading", () => {
  const sydney = (local: string) => Date.parse(`${local}+11:00`);
  const at = sydney("2026-12-03T11:09:00");
  const weeklyResets = [sydney("2026-12-07T22:00:00"), sydney("2026-12-09T00:00:00")] as const;
  const standing: UsageStanding = {
    at,
    timeZone: "Australia/Sydney",
    accounts: ["a", "b", "c", "d", "e"],
    fiveHour: {
      usedPercent: 16.2,
      accountsRead: 5,
      resets: [sydney("2026-12-03T15:30:00"), sydney("2026-12-03T14:00:00")],
    },
    weekly: [
      {
        windowId: "seven_day",
        label: "Weekly",
        usedPercent: 42.8,
        resets: weeklyResets,
        pastWeeks: [37, 33.8, 46.6, 21.8, 19.6, 17.8, 46.2, 54.6, 35],
      },
      {
        windowId: "seven_day_fable",
        label: "Fable weekly",
        usedPercent: 58.4,
        resets: weeklyResets,
        pastWeeks: [49.8, 26.8, 70.4, 33.6, 27.2, 26.4, 71.8, 65.2, 41],
      },
    ],
  };
  const header =
    "5 Claude accounts shared by this server's agents, Thu 3 Dec 11:09 am (Australia/Sydney). Used is the mean across the accounts.\n\n";

  it("three or more past weeks, with the script line (the plan's sample, word for word)", () => {
    expect(
      renderReading({
        ...standing,
        scripts: { costUsd: 371.6, since: sydney("2026-12-02T13:21:00") },
      }),
    ).toBe(
      header +
        "                used   same weekday and time in past weeks    resets\n" +
        "  5-hour         16%   not compared (a window lasts 5 hours)  2 pm to 3:30 pm today\n" +
        "  Weekly         43%   18% to 55%, middle 35% (9 weeks)       Mon 10 pm to Wed 12 am\n" +
        "  Fable weekly   58%   26% to 72%, middle 41% (9 weeks)       Mon 10 pm to Wed 12 am\n\n" +
        "Scripts run from this thread have drawn about $370 at pi's prices since Wed 2 Dec 1:21 pm.",
    );
  });

  const weeklyRow = (pastWeeks: ReadonlyArray<number>) =>
    renderReading({ ...standing, weekly: [{ ...standing.weekly[0]!, pastWeeks }] });

  it("two past weeks, one, and none", () => {
    expect(weeklyRow([41, 30])).toBe(
      header +
        "                used   same weekday and time in past weeks    resets\n" +
        "  5-hour         16%   not compared (a window lasts 5 hours)  2 pm to 3:30 pm today\n" +
        "  Weekly         43%   30% and 41% (2 weeks)                  Mon 10 pm to Wed 12 am",
    );
    expect(weeklyRow([35.4]).split("\n").at(-1)).toBe(
      "  Weekly         43%   35% (1 week)                           Mon 10 pm to Wed 12 am",
    );
    expect(weeklyRow([]).split("\n").at(-1)).toBe(
      "  Weekly         43%   none recorded yet                      Mon 10 pm to Wed 12 am",
    );
  });

  it("no 5-hour window running, some accounts unread, none read", () => {
    const fiveHour = (value: UsageStanding["fiveHour"]) =>
      renderReading({ ...standing, fiveHour: value, weekly: [] });
    expect(fiveHour({ usedPercent: 0, accountsRead: 5, resets: [] })).toBe(
      header +
        "                used   same weekday and time in past weeks    resets\n" +
        "  5-hour          0%   not compared (a window lasts 5 hours)  no window running",
    );
    expect(
      fiveHour({ usedPercent: 20, accountsRead: 4, resets: [sydney("2026-12-03T14:00:00")] }),
    ).toBe(
      header +
        "                used   same weekday and time in past weeks    resets\n" +
        "  5-hour         20%   not compared (a window lasts 5 hours)  2 pm today\n" +
        "5-hour figures cover 4 of the 5 accounts.",
    );
    expect(fiveHour(null)).toBe(
      header +
        "                used   same weekday and time in past weeks  resets\n" +
        "  5-hour               not read in the last 30 minutes",
    );
  });

  it("a reset later today, and one on the same weekday next week", () => {
    const monday = sydney("2026-11-23T17:00:00");
    expect(
      renderReading({
        ...standing,
        at: monday,
        fiveHour: null,
        weekly: [
          {
            ...standing.weekly[0]!,
            resets: [sydney("2026-11-23T22:00:00"), sydney("2026-11-30T17:00:00")],
          },
        ],
      })
        .split("\n")
        .at(-1),
    ).toBe(
      "  Weekly         43%   18% to 55%, middle 35% (9 weeks)     10 pm today to next Mon 5 pm",
    );
  });

  it("no proxy pool, and no script line without priced calls", () => {
    expect(renderReading(null)).toBe(
      "This server reads no pooled Claude accounts, so there is no usage reading to give.",
    );
    expect(renderReading({ ...standing, scripts: { costUsd: 0, since: at } })).toBe(
      renderReading(standing),
    );
    expect(renderReading(standing)).not.toContain("Scripts");
  });
});
