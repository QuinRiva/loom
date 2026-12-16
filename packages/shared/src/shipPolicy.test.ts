// oxlint-disable effecttsgo/node-builtin-import -- writes policy files to a temp folder
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { resolveMergeAuthority } from "./shipPolicy.ts";

const tmpDirs: Array<string> = [];
const project = (config?: string): string => {
  const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "ship-policy-"));
  tmpDirs.push(root);
  if (config !== undefined) {
    NodeFS.mkdirSync(NodePath.join(root, ".t3code"), { recursive: true });
    NodeFS.writeFileSync(NodePath.join(root, ".t3code", "ship.json"), config);
  }
  return root;
};

afterEach(() => {
  while (tmpDirs.length > 0) NodeFS.rmSync(tmpDirs.pop()!, { recursive: true, force: true });
});

describe("resolveMergeAuthority", () => {
  it("defaults to human when no config is present", () => {
    expect(resolveMergeAuthority(project())).toBe("human");
  });
});
