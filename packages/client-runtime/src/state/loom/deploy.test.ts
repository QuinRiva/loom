import { EnvironmentId, LOOM_WS_METHODS, type LoomDeployEvent } from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import {
  AVAILABLE_CONNECTION_STATE,
  PrimaryConnectionTarget,
  type PreparedConnection,
  type SupervisorConnectionState,
} from "../../connection/model.ts";
import { EnvironmentSupervisor } from "../../connection/supervisor.ts";
import type { WsRpcProtocolClient } from "../../rpc/protocol.ts";
import type { RpcSession } from "../../rpc/session.ts";
import { type LoomDeployState, subscribeDeployState } from "./deploy.ts";

const running: LoomDeployState = {
  available: {
    release: { id: "20261111-005403-d8e999a", sha: "d8e999aeeee" },
    stopAfterSeconds: 150,
  },
  status: null,
  notice: null,
  restarting: null,
};

describe("subscribeDeployState", () => {
  const session = (events: ReadonlyArray<LoomDeployEvent>): RpcSession =>
    ({
      client: {
        [LOOM_WS_METHODS.subscribeDeploy]: () =>
          Stream.fromIterable(events).pipe(Stream.concat(Stream.never)),
      } as unknown as WsRpcProtocolClient,
    }) as RpcSession;
  const available: LoomDeployEvent = { type: "available", ...running.available! };
  const restarting: LoomDeployEvent = {
    type: "restarting",
    at: "2026-11-12T03:17:32.000Z",
    reason: "deploy",
    releaseId: "20261112-031502-ab12cd3",
  };

  it.effect("drops the restart warning once the restarted server answers", () =>
    Effect.gen(function* () {
      const active = yield* SubscriptionRef.make(Option.none<RpcSession>());
      const supervisor = EnvironmentSupervisor.of({
        target: new PrimaryConnectionTarget({
          environmentId: EnvironmentId.make("environment-1"),
          label: "Loom",
          httpBaseUrl: "https://loom.example.test",
          wsBaseUrl: "wss://loom.example.test",
        }),
        state: yield* SubscriptionRef.make<SupervisorConnectionState>(AVAILABLE_CONNECTION_STATE),
        session: active,
        prepared: yield* SubscriptionRef.make(Option.none<PreparedConnection>()),
        connect: Effect.void,
        disconnect: Effect.void,
        retryNow: Effect.void,
      });
      const states = yield* Queue.unbounded<LoomDeployState>();
      yield* subscribeDeployState().pipe(
        Stream.runForEach((state) => Queue.offer(states, state)),
        Effect.provideService(EnvironmentSupervisor, supervisor),
        Effect.forkChild,
      );

      yield* SubscriptionRef.set(active, Option.some(session([available, restarting])));
      yield* Queue.take(states);
      expect((yield* Queue.take(states)).restarting).toEqual(restarting);

      yield* SubscriptionRef.set(active, Option.none());
      yield* SubscriptionRef.set(active, Option.some(session([available])));
      expect(yield* Queue.take(states)).toMatchObject({ available, restarting: null });
    }),
  );
});
