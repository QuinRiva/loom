// The User-Agent an eval script's model call carries through the local Claude proxy, which logs it
// verbatim and never routes on it; the evals build it, the server's proxy-log reader parses it back.
//   loom-script/1 (<script name>; thread <thread id>)   or, with no thread,   loom-script/1 (<script name>)
// A thread id contains colons and is kept exactly as sent.

export interface ScriptUsageTag {
  readonly script: string;
  readonly threadId: string | null;
}

export const scriptUsageTag = (script: string, threadId?: string | null): string =>
  `loom-script/1 (${script}${threadId ? `; thread ${threadId}` : ""})`;

export const parseScriptUsageTag = (userAgent: string): ScriptUsageTag | null => {
  const match = /^loom-script\/1 \((.+?)(?:; thread (.+))?\)$/.exec(userAgent);
  return match ? { script: match[1]!, threadId: match[2] ?? null } : null;
};
