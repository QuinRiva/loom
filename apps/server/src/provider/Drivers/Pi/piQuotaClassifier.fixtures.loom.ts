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

/** Usage limits on wording alone, with no health mark. */
export const PI_QUOTA_ERROR_TEXTS: ReadonlyArray<PiQuotaErrorText> = [
  { label: "V1 quota wording beside a 429", text: "429 usage limit reached; resets at 23:00" },
  { label: "proxy pool cooling down (recorded)", text: COOLING_DOWN_OPUS },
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
  {
    label: "ChatGPT subscription limit (composed)",
    text: "You have hit your ChatGPT usage limit (plus plan). Try again in ~158 min.",
    retryAfterMs: 158 * 60_000,
  },
];

/** A throttle that is a usage limit only when the account already carries an active mark. */
export const PI_ACCOUNT_RATE_LIMIT_TEXT = ACCOUNT_RATE_LIMIT;

/** Never usage limits, mark or not. */
export const PI_NON_QUOTA_ERROR_TEXTS: ReadonlyArray<string> = [
  "[HTTP 400] invalid_request_error: rate limit",
  "529 overloaded_error",
];
