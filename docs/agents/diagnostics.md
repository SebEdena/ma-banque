# Diagnostics

How to gather detail on a reported bug when the report alone doesn't pin it down.
Written for whoever is helping a user reproduce, not for the user to read as-is.

## Opening DevTools on the Tauri build

| Build                                             | DevTools                                               |
| ------------------------------------------------- | ------------------------------------------------------ |
| `npm run start:mock` (plain Angular in a browser) | the browser's own DevTools — F12                       |
| `npm run tauri dev` / `npm run tauri:build:debug` | available — right-click → "Inspect", or `Ctrl+Shift+I` |
| A released install (`npm run tauri build`)        | **not available**                                      |

`src-tauri/tauri.conf.json` has no devtools setting at all: Tauri 2 decides from
the `tauri` crate's `devtools` Cargo feature, which is only implied for debug
builds. To get DevTools in a release build, add the feature in
`src-tauri/Cargo.toml`:

```toml
tauri = { version = "2.11.3", features = ["devtools"] }
```

and rebuild. Ship that only as a one-off diagnostic build handed to the user who
reported the problem — it is not something to leave on in a release.

If the user can't run a custom build, fall back to the log file (below), which a
normal release already writes.

## Confirming a stale-frontend-cache bug

The class of bug: the backend figure is right, the screen keeps showing an older
one until the app is restarted. The 2026-12 "bank balance doesn't update" report
was exactly this — see `.scratch/entries/issues/07-refresh-account-figures-after-entry-mutations.md`.

Every account figure the UI shows (balance, last-entry date) is derived by Rust
on each read of `list_active_accounts` / `list_archived_accounts`; nothing is
cached on the Rust side. So a figure that is stale on screen but correct after a
restart is always a frontend cache that was not refetched — in practice
`AccountsStore`.

In the DevTools **Network** tab Tauri invokes are not visible (they are not HTTP),
so watch the **Console** instead:

1. Open DevTools before reproducing.
2. Make the invoke visible. The frontend never calls `invoke()` outside the
   `*-api.ts` services, so the cheapest probe is a one-line
   `console.count('list_active_accounts')` at the top of
   `AccountsApi.listActiveAccounts` (`src/app/data/accounts/accounts-api.ts`) in
   a dev or diagnostic build. The Console then shows a running count.

3. Reproduce: open an account, add/edit/delete an entry, and watch whether
   `list_active_accounts` fires **after** the save.
   - It fires and the header's "Solde" pill still shows the old figure → the bug
     is in rendering or in the `account` computed, not in fetching.
   - It does not fire → a mutation site is missing its
     `AccountsStore.refreshFigures()` call. Compare against the call sites in
     `src/app/features/account/account.ts` (`save`, `confirmDelete`, `generateDue`).
   - It fires and the figure is right → not this bug; collect what the user did
     in full.

Reconciling a row deliberately does **not** refetch the accounts: the balance is
the signed sum of every entry, reconciled or not, so the pill and the home cards
can't move. If a user reports the balance changing on a reconcile, that is a
backend bug, not a cache one.

## Log file from a user's machine

A release build already writes a log file — `tauri_plugin_log` is registered
unconditionally in `src-tauri/src/lib.rs`, at `Info` level, to the OS log
directory. No change is needed to ask a user for logs.

| Platform | Path                                         |
| -------- | -------------------------------------------- |
| Windows  | `%APPDATA%\com.sebedena.mabanque\logs\`      |
| Linux    | `~/.local/share/com.sebedena.mabanque/logs/` |
| macOS    | `~/Library/Logs/com.sebedena.mabanque/`      |

Ask the user to zip that `logs` folder and send it. Nothing in it is
account-identifying beyond what the app itself writes, but read it before
forwarding anywhere.

What is _not_ logged today: individual command invocations. Only errors reach the
log (`log::error!` call sites). If a future report needs a per-command trace,
raise the plugin's level to `Debug` and add an `info!` at the command boundary in
`src-tauri/src/commands/` — a dedicated change, not something to leave in.
