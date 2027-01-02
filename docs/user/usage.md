# Usage and limits

Open **Usage** (`mod+u`) and enable **Show in Usage** for each provider you want scanned under **Settings → Providers**. This allows reading local history and, for some providers, sign-in data. Costs estimate API prices and can differ from your bill. `/wrapped` shows your year.

Scanned history defaults to 92 days. Change `usageHistoryRetentionDays` in `userdata/settings.json`. Views cover up to 90 days.

## Read usage from the CLI

Run these commands on the machine hosting your T3 Code server. Each prints one JSON object for the running local environment. Use `--base-dir /path/to/t3-home` or `T3CODE_HOME` to select another local server.

```sh
t3 usage limits
t3 usage tokens
t3 usage cost --since 2026-09-01 --until 2026-09-26
```

`limits` reads cached quotas, counts duplicate accounts once, and reports remaining percentages, reset times, and when each account was checked. HTTP quotas appear under `quotaSources`. Check `notices` for failed readings. The command never refreshes providers or spends reset credits.

Dates are inclusive UTC. Check `unpricedRecords` for missing prices and `accessRequests` for providers awaiting permission.

## Custom model prices and filtering

- **Custom prices & model mapping**: Open the environment dropdown on **Usage → Model prices** (or click **Set price** on an unpriced model) to set USD per million input/output/cache tokens, or set **Map to** to merge a preview/alias model ID into a target model's totals.
- **Filter models**: Add `usageModelFilter` to `<t3-home>/userdata/settings.json` (applied before **Map to**):

```json
{
  "usageModelFilter": {
    "include": [{ "provider": "claude", "model": "orbit-1" }, { "model": "orbit-2" }],
    "exclude": [{ "model": "drift-9" }]
  }
}
```

## Subscription limits

**Usage → Limits** pools subscription quotas per provider across connected environments and hubs (deduplicating the same account signed in on multiple machines).

Use `/usage-limits` for the current model. Pure API keys rarely report quotas. Antigravity can count the same Google account once per environment. **Use reset** spends banked Codex or Claude reset credits where supported.

## Connect a CLIProxyAPI hub

Open **Settings → Providers → Usage sources → Add source → CLIProxyAPI hub** (**Add usage source** on mobile), choose the environment, and enter the hub URL and management key. Pools Codex, Claude, and Grok accounts under **Usage → Limits** (including Codex **Use reset**). Configure the provider's endpoint to the same URL if you want threads to display that hub's limits.

If Claude threads run through the hub, also [set it up to keep Claude's prompt cache](./providers-claude.md#openrouter-and-local-routers).

<!-- loom: hub login health, the re-login reminder and in-app login. -->

A Claude account whose login the hub can no longer refresh is flagged in the subscription meter
and at the top of **Usage → Limits** about four hours before it stops working, with the time it
will stop; the hub itself still reports it as active until then. Once it has stopped, it shows as
signed out with the hub's reason and no longer counts toward the pool. Log in to the account on
the hub again to clear either warning; the warning clears within a few minutes of the new login.

Claude browser logins last about four weeks, so Loom also reminds you to log in again before they
expire, one account at a time: accounts are due at least four days apart, each by the last weekday
before it could expire; the latest-expiring keeps its date and each earlier one is asked a little
early if that keeps them spread out, so a holiday never takes the whole pool at once. The reminder
appears above the composer from the weekday before the due day (three weekdays for an account
someone else logs in), in the subscription meter, and on **Usage → Limits**. **Log in…** opens the
sign-in: open the page (or copy the link to the account's owner), sign in as that account, and
paste back the code claude.ai shows, or the whole address of the page it ends on. **Snooze until
tomorrow** hides the composer reminder until 08:00 on that device only. Logins made outside Loom
are picked up too. A one-year `claude setup-token` token is reminded two weeks before it expires.

A provider's pooled usage sources find their hub accounts by email, so a re-login that renames the
account's auth file needs no settings change. A usage source that matches no account the hub pools
is flagged as unlinked in the same places: failover cannot see that account until its token file
path is corrected or the account is back in the hub's pool.

## Connect an HTTP quota source

Open **Settings → Providers → Usage sources → Add source → HTTP quota source** (**Add usage source** on mobile) with a GET endpoint (and optional bearer token) returning:

```json
{
  "version": 1,
  "accounts": [
    {
      "id": "primary",
      "label": "My coding plan",
      "providerInstanceId": "work-codex",
      "windows": [
        {
          "id": "monthly",
          "kind": "monthly",
          "label": "Monthly budget",
          "usedPercent": 35,
          "resetsAt": "2026-12-01T00:00:00Z"
        }
      ]
    }
  ]
}
```

`kind` is `session`, `weekly`, `monthly`, or `other`. Setting `providerInstanceId` binds the quota windows to that instance's thread details card.
