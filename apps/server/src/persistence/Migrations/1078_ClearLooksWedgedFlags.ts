import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// The retired "looks wedged" check raised `needs_guidance` under `server:workstream-wake-deferred:`
// ids and was the only thing that cleared them; clear any still standing. Each episode's raise, with
// its command id, is in `loom_thread_history` (the event log itself is pruned to a day).
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    UPDATE loom_thread_workstream
    SET attention = (
          SELECT json_group_array(value) FROM json_each(attention) WHERE value <> 'needs_guidance'
        ),
        attention_episodes = json_remove(attention_episodes, '$.needs_guidance')
    WHERE instr(attention, '"needs_guidance"') > 0
      AND EXISTS (
        SELECT 1 FROM loom_thread_history h
        WHERE h.event_id = json_extract(loom_thread_workstream.attention_episodes, '$.needs_guidance')
          AND h.command_id LIKE 'server:workstream-wake-deferred:%'
      )
  `;
});
