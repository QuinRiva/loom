import { createLeftForYouAtoms } from "@t3tools/client-runtime/state/loom/humanSteps";

import { environmentCatalog } from "../../connection/catalog";
import { connectionAtomRuntime } from "../../connection/runtime";
import { environmentPresentations } from "../../state/presentation";
import { environmentProjects } from "../../state/projects";
import { environmentShell, expectsPrimaryEnvironment } from "../../state/shell";
import { environmentThreadShells } from "../../state/threads";

export const leftForYou = createLeftForYouAtoms({
  runtime: connectionAtomRuntime,
  catalogValueAtom: environmentCatalog.catalogValueAtom,
  connectionPhaseAtom: environmentPresentations.connectionPhaseAtom,
  shellStateValueAtom: environmentShell.stateValueAtom,
  threadShellAtom: environmentThreadShells.quietThreadShellAtom,
  projectAtom: environmentProjects.projectAtom,
  requiresPrimaryEnvironment: expectsPrimaryEnvironment(),
});
