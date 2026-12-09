# Loom: checks that say a thread is stuck

The Loom control plane tells an orchestrator, and the board, when a child looks stuck: stalled mid-turn, a failed run, gone quiet, waiting for a brief, or unable ever to start. Each check that skipped one of the three steps below raised false alarms, often enough that orchestrators learnt to ignore them. A new check takes all three before it speaks:

1. **Look at the thread itself**: its own output and in-flight tool calls (the liveness heartbeat), not a by-product such as message timestamps, which stand still while an agent works through tool calls.
2. **Wait, counting from the event that caused the state** (the turn ending, the cancel, the archive, the dependency change), never from an older stamp such as when the thread or its dependencies were created.
3. **Do not interrupt the orchestrator that caused it while it is still acting.** Hold while the parent's turn runs, up to a ceiling. An orchestrator re-planning cancels a chain one node at a time, and every graph in between looks broken.

For alarms about the shape of the graph (the blocked-child flag and the deadlock notice), steps 2 and 3 are `blockMaySpeak` in [`rails.ts`](../../apps/server/src/loom/orchestration/dispatcher/rails.ts). Route a new alarm of that kind through it instead of giving it its own wait.
