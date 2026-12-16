// oxlint-disable effecttsgo/node-builtin-import -- writes role files to a temp folder
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { describe, expect, it } from "vite-plus/test";

import {
  DELEGATION as DELEGATION_PROVIDER_TOOLS,
  HISTORY,
  HUMAN_INPUT as HUMAN_INPUT_PROVIDER_TOOLS,
  LEAF_CORE,
  PULL_REQUESTS,
  SCHEDULING,
} from "../../mcp/toolkits/workstream/families.ts";
import { listRoleOverlays, loadRoleOverlay } from "./roleOverlay.ts";

/** What the loader auto-unions into every restricted role allowlist. */
const LIFELINE = [...LEAF_CORE];

/** The fixture orchestrator's profile; every role without `tools:` takes it less scheduling. */
const DEFAULT_PROFILE = ["read", "bash", ...LIFELINE, ...DELEGATION_PROVIDER_TOOLS, ...HISTORY];
const ORCH_PROFILE = [...DEFAULT_PROFILE, ...SCHEDULING];

/**
 * `<tmp>/builtin/` stands in for the server's roles (orchestrator with a profile, and a
 * profile-less coder, always present); `<tmp>/repo/` is a git checkout (empty `.git` file, as a
 * worktree carries) with an optional `.t3code/roles/`; `<tmp>/repo/sub/dir` is
 * the project root a thread launches from.
 */
const fixture = (builtin: Record<string, string> = {}, project?: Record<string, string>) => {
  const tmp = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "role-overlay-"));
  const builtinDir = NodePath.join(tmp, "builtin");
  const repo = NodePath.join(tmp, "repo");
  const projectRoot = NodePath.join(repo, "sub", "dir");
  const write = (dir: string, files: Record<string, string>) => {
    NodeFS.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      NodeFS.writeFileSync(NodePath.join(dir, name), content, "utf8");
    }
  };
  write(builtinDir, {
    "orchestrator.md":
      "---\ntools: [read, bash]\ntoolsets: [delegation, history, scheduling]\n---\nORCH OVERLAY",
    "coder.md": "CODER OVERLAY",
    ...builtin,
  });
  NodeFS.mkdirSync(projectRoot, { recursive: true });
  NodeFS.writeFileSync(NodePath.join(repo, ".git"), "", "utf8");
  if (project) write(NodePath.join(repo, ".t3code", "roles"), project);
  const lookup = { projectRoot, builtinDir };
  return { tmp, repo, write, lookup };
};

describe("loadRoleOverlay", () => {
  it.each([null])("defaults a role of %s to the orchestrator", (role) => {
    expect(loadRoleOverlay({ role, ...fixture().lookup })).toEqual({
      prompt: "ORCH OVERLAY",
      tools: ORCH_PROFILE,
      delegation: true,
    });
  });

  it("auto-unions the leaf lifeline (leaf-core) without duplicating, and nothing more", () => {
    const { lookup } = fixture({
      "assessor.md":
        "---\ntools: [read_full, mcp__t3-code__workstream_submit]\n---\nASSESSOR OVERLAY",
    });
    const overlay = loadRoleOverlay({ role: "assessor", ...lookup });
    expect([...overlay.tools].sort()).toEqual(["read_full", ...LIFELINE].sort());
    // Every lifeline tool present exactly once, even when the role names one itself.
    expect(overlay.tools.filter((tool) => tool === "mcp__t3-code__workstream_submit")).toHaveLength(
      1,
    );
    // The dormant families are NOT resident for a role that doesn't name them.
    for (const dormant of [
      ...DELEGATION_PROVIDER_TOOLS,
      ...HUMAN_INPUT_PROVIDER_TOOLS,
      ...PULL_REQUESTS,
    ]) {
      expect(overlay.tools).not.toContain(dormant);
    }
  });

  // The role files' allowlists are long, and `vp check --fix` reformats them:
  // prettier's canonical form for a long flow sequence puts the bracket block on
  // the lines AFTER the key. Both wrap shapes must parse, or a reformat silently
  // drops the whole allowlist and the role falls back to the default profile.
  it.each([
    ["hand-wrapped", ["tools: [read, bash,", "  edit, write,", "  fd, rg]"]],
    [
      "prettier-expanded",
      [
        "tools:",
        "  [",
        "    read,",
        "    bash,",
        "    edit,",
        "    write,",
        "    fd,",
        "    rg,",
        "  ]",
      ],
    ],
  ])("parses a %s inline `tools:` list", (_shape, frontmatter) => {
    const { lookup } = fixture({
      "shipper.md": ["---", ...frontmatter, "---", "SHIP"].join("\n"),
    });
    const overlay = loadRoleOverlay({ role: "shipper", ...lookup });
    expect([...overlay.tools].sort()).toEqual(
      ["read", "bash", "edit", "write", "fd", "rg", ...LIFELINE].sort(),
    );
  });
});

describe("the shipped roles/ directory", () => {
  // Real files, default built-in dir; a bare temp root has no overlay.
  const projectRoot = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "role-overlay-shipped-"));
  const names = listRoleOverlays({ projectRoot }).map((role) => role.name);

  it("every built-in parses to a prompt and a tool profile", () => {
    for (const role of names) {
      const overlay = loadRoleOverlay({ role, projectRoot });
      // Non-empty, and no frontmatter leaked into the body (an unclosed `---`).
      expect(overlay.prompt, role).toMatch(/^(?!---)\S/);
      expect(overlay.tools.length, role).toBeGreaterThan(LIFELINE.length);
    }
  });
});
