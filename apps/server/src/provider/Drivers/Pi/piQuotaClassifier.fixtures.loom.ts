/**
 * Pi error texts `classifyPiFailure` reads as usage limits. "recorded" texts are verbatim from
 * V1's tests or CLI Proxy session transcripts; "composed" ones wrap pi-ai 1.0.3's retry templates
 * around a recorded body.
 *
 * @module provider/Drivers/Pi/piQuotaClassifier.fixtures
 */

export interface PiQuotaErrorText {
  readonly label: string;
  readonly text: string;
  /** The provider's wait the text names, when it names one. */
  readonly retryAfterMs?: number;
}

const COOLING_DOWN_OPUS =
  '429 {"type":"error","error":{"type":"rate_limit_error","message":"All credentials for model claude-opus-5 are cooling down"}}';
const ACCOUNT_RATE_LIMIT =
  '429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account\'s rate limit. Please try again later."}}';

/** The commonest recorded form: 22 of 35 "(reset after …)" refusals named under a minute. */
export const COOLING_DOWN_7S =
  '429 {"type":"error","error":{"type":"rate_limit_error","message":"All credentials for model claude-fable-5-2 are cooling down (last error: rate_limit_error: This request would exceed your account\'s rate limit. Please try again later.) (reset after 7s)"}}';

/** Usage limits on wording alone, with no health mark. */
export const PI_QUOTA_ERROR_TEXTS: ReadonlyArray<PiQuotaErrorText> = [
  { label: "V1 quota wording beside a 429", text: "429 usage limit reached; resets at 23:00" },
  { label: "V1 weekly window", text: "weekly limit reached" },
  { label: "proxy pool cooling down (recorded)", text: COOLING_DOWN_OPUS },
  {
    label: "proxy pool cooling down with last error (recorded)",
    text: '429 {"type":"error","error":{"type":"rate_limit_error","message":"All credentials for model claude-fable-5-1 are cooling down (last error: claude Fast upstream request failed with status 429)"}}',
  },
  {
    label: "proxy pool cooling down past pi's Retry-After cap (composed)",
    text: `Server requested 3639s retry delay (max: 60s). ${COOLING_DOWN_OPUS}`,
    retryAfterMs: 3_639_000,
  },
  {
    label: "account 5-hour rejection past pi's Retry-After cap (composed; Retry-After recorded)",
    text: `Server requested 3639s retry delay (max: 60s). ${ACCOUNT_RATE_LIMIT}`,
    retryAfterMs: 3_639_000,
  },
  // Its "(reset after …)" is the soonest account's probe backoff, so no wait is read from it.
  {
    label: "proxy pool cooling down with a seconds-long backoff (recorded)",
    text: COOLING_DOWN_7S,
  },
  {
    label: "proxy pool cooling down with an hours-long backoff (recorded)",
    text: '429 {"type":"error","error":{"type":"rate_limit_error","message":"All credentials for model claude-fable-5-2 are cooling down (last error: rate_limit_error: This request would exceed your account\'s rate limit. Please try again later.) (reset after 1h19m46s)"}}',
  },
  {
    label: "ChatGPT subscription limit (composed)",
    text: "You have hit your ChatGPT usage limit (plus plan). Try again in ~158 min.",
    retryAfterMs: 158 * 60_000,
  },
  {
    label: "OpenAI insufficient_quota",
    text: '429 {"error":{"message":"You exceeded your current quota, please check your plan and billing details.","type":"insufficient_quota","code":"insufficient_quota"}}',
  },
];

/** A throttle that is a usage limit only when the account already carries an active mark. */
export const PI_ACCOUNT_RATE_LIMIT_TEXT = ACCOUNT_RATE_LIMIT;

/** Never usage limits, mark or not. */
export const PI_NON_QUOTA_ERROR_TEXTS: ReadonlyArray<string> = [
  '400 {"type":"error","error":{"type":"invalid_request_error","message":"messages.3.content.1.tool_use.id: String should match pattern \'^[a-zA-Z0-9_-]+$\'"}}',
  "[HTTP 400] invalid_request_error: rate limit",
  "529 overloaded_error",
  "context length exceeded",
  "401 authentication_error: invalid x-api-key",
];
