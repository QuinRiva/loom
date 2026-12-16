import { AuthEnvironmentMaintainScope, LOOM_WS_METHODS } from "@t3tools/contracts";
import { assert, it } from "@effect/vitest";

import { requiredScopeForRpcMethod } from "../../auth/RpcAuthorization.ts";

it("the server requires environment:maintain to start or cancel a deploy", () => {
  for (const method of [LOOM_WS_METHODS.startDeploy, LOOM_WS_METHODS.cancelDeploy]) {
    assert.equal(requiredScopeForRpcMethod(method), AuthEnvironmentMaintainScope);
  }
});
