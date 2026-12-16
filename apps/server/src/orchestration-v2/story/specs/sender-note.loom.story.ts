// loom: pi's adapter labels a scheduled fire itself (provenance.loom.ts), so pi gets no second
// sender note from upstream (DL-2074, DL-3515); re-homed from the deleted ProviderTurnStartService
// test in pull 19 (DL-3512).
import { describe, it } from "@effect/vitest";
import { ProviderDriverKind, ProviderInstanceId, ScheduledTaskId } from "@t3tools/contracts";

import { Story, Thread } from "../Story.ts";

describe("Spec: sender note (loom)", () => {
  it.effect.each([
    { driver: "pi", text: /^Run the nightly sweep$/ },
    { driver: "codex", text: /^\[T3 Code: scheduled task "nightly".*\n\nRun the nightly sweep$/s },
  ] as const)(
    "adds upstream's sender note to a scheduled fire unless the driver is pi: $driver",
    ({ driver, text }) => {
      const story = Story.make({
        name: `sender-note-${driver}`,
        defaultModel: { instanceId: ProviderInstanceId.make(driver), model: "default" },
        providers: {
          pi: { driver: ProviderDriverKind.make("pi") },
          codex: { driver: ProviderDriverKind.make("codex") },
        },
      });
      const t = Thread.ref(`sender-note-${driver}`);
      const provider = driver === "pi" ? story.providers.pi : story.providers.codex;
      return story(
        Story.when(Thread.create(t)),
        Story.when(
          Thread.send(t, "Run the nightly sweep", {
            scheduledTaskId: ScheduledTaskId.make("nightly"),
          }),
        ),
        Story.call(provider.startTurn, { threadId: t, text }),
        Story.succeed(provider.startTurn),
      );
    },
  );
});
