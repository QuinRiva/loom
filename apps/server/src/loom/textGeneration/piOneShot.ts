/**
 * Loom's free-form one-shot model call (upstream's `TextGeneration` has none): the same ephemeral,
 * tools-off `pi --mode rpc` launch as `PiTextGeneration`, on the project's text-generation instance,
 * which must be Pi. Extensions stay on because cliproxy is extension-registered.
 */
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import { TextGenerationError } from "@t3tools/contracts/git";
import { PiSettings } from "@t3tools/provider-pi/settings";
import { resolveProjectSettings } from "@t3tools/shared/projectSettings";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { ServerConfig } from "../../config.ts";
import {
  makePiRpcConnection,
  piRecordField,
  piRecordString,
  resolvePiModelSlug,
} from "@t3tools/provider-pi/server/rpc";
import { buildPiRpcLaunch, resolvePiLaunchArgs } from "@t3tools/provider-pi/server/mcpInjection";
import { piTurnErrorDetail, resolveLoomPiBinaryPath } from "@t3tools/provider-pi/server/loom";
import { deriveProviderInstanceConfigMap } from "../../provider/ProviderInstanceRegistryHydration.ts";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import { ServerSettingsService } from "../../serverSettings.ts";

const decodePiSettings = Schema.decodeUnknownEffect(PiSettings);
const isTextGenerationError = Schema.is(TextGenerationError);

export interface PiOneShotInput {
  /** Names the generation in errors and logs. */
  readonly operation: string;
  readonly projectId: ProjectId;
  /** The pi process's cwd; the server's when null. */
  readonly cwd: string | null;
  readonly prompt: string;
  /** A `provider/model` slug overriding the text-generation selection's model. */
  readonly model?: string | undefined;
}

/** Builds the runner: one prompt in, the reply's trimmed text out. */
export const makePiOneShot = Effect.gen(function* () {
  const serverSettings = yield* ServerSettingsService;
  const { cwd: serverCwd } = yield* ServerConfig;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  return (input: PiOneShotInput): Effect.Effect<string, TextGenerationError> => {
    const fail = (detail: string, cause?: unknown) =>
      new TextGenerationError({ operation: input.operation, detail, cause });
    return Effect.gen(function* () {
      const settings = yield* serverSettings.getSettings;
      const selection = resolveProjectSettings(settings, input.projectId).settings
        .textGenerationModelSelection;
      const instance = deriveProviderInstanceConfigMap(settings)[selection.instanceId];
      if (instance?.driver !== "pi")
        return yield* fail(`Text generation instance '${selection.instanceId}' is not Pi.`);
      const pi = yield* decodePiSettings(instance.config ?? {});
      const launchArgs = resolvePiLaunchArgs(pi.launchArgs);
      if (!launchArgs.ok) return yield* fail(launchArgs.message);
      const launch = buildPiRpcLaunch({
        launchArgs: launchArgs.args,
        environment: yield* mergeProviderInstanceEnvironment(instance.environment),
        mcpSession: undefined,
        extensionPath: undefined,
        ephemeral: true,
        shortLived: true,
        disableExtensions: false,
        disableTools: true,
      });
      const connection = yield* makePiRpcConnection({
        command: resolveLoomPiBinaryPath(pi.binaryPath || "pi"),
        args: launch.args,
        cwd: input.cwd ?? serverCwd,
        env: launch.env,
      });
      const model = input.model ?? selection.model;
      if (model !== "default") {
        const inventory = yield* connection
          .request({ type: "get_available_models" })
          .pipe(Effect.orElseSucceed(() => undefined));
        const parsed = resolvePiModelSlug(model, piRecordField(inventory, "models"));
        if (parsed === null) return yield* fail(`Bad Pi model '${model}'.`);
        yield* connection.request({ type: "set_model", ...parsed });
      }
      yield* connection.request({ type: "prompt", message: input.prompt });
      // As PiTextGeneration: a failure arrives on the assistant `message_end`, and only the
      // latest counts, since pi can retry and still answer.
      let turnError: string | undefined;
      while (true) {
        const event = yield* Queue.take(connection.events);
        if (event["type"] === "agent_settled") break;
        const message = event["message"];
        if (event["type"] === "message_end" && piRecordString(message, "role") === "assistant") {
          turnError =
            piRecordString(message, "stopReason") === "error"
              ? piTurnErrorDetail(piRecordString(message, "errorMessage"))
              : undefined;
        }
        // No user is present: cancel extension dialogs rather than wait for the timeout.
        if (
          event["type"] === "extension_ui_request" &&
          ["select", "confirm", "input", "editor"].includes(String(event["method"]))
        ) {
          yield* connection.send({
            type: "extension_ui_response",
            id: event["id"],
            cancelled: true,
          });
        }
      }
      if (turnError !== undefined) return yield* fail(turnError);
      const data = yield* connection.request({ type: "get_last_assistant_text" });
      const text = (data as { text?: unknown } | null)?.text;
      if (typeof text !== "string" || text.trim() === "")
        return yield* fail("Pi returned no text.");
      return text.trim();
    }).pipe(
      Effect.scoped,
      Effect.mapError((cause) =>
        isTextGenerationError(cause) ? cause : fail(`${input.operation} failed.`, cause),
      ),
      Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    );
  };
});
