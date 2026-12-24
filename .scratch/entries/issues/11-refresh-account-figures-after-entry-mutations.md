# 07 — Refresh the account figures after an entry mutation

**What to build:** The account header's "Solde" pill and the home screen's account cards show the balance as it is _now_, not as it was when the screen was first opened. Today both read `AccountsStore`, which only refetches from its own account CRUD methods — so every entry the user creates, edits or deletes, and every recurring occurrence generated on open, leaves both surfaces frozen until the app is restarted.

Root cause: Rust derives `balance` and `last_entry_date` from the register on every read of `list_active_accounts` / `list_archived_accounts`, so the backend figure is always correct. `AccountsStore` loads both lists once in its constructor and reloads only from `create`/`update`/`archive`/`unarchive`/`delete`. Nothing in the entries flow (`Account.save`, `confirmDelete`, recurring generation) touches it. Universal, not user- or data-specific.

Reported as "bank balance does not update except after app restart". Not to be confused with the reconciliation panel's `bank_balance`, which is a user-entered figure and was never affected.

**Blocked by:** None — can start immediately

**Status:** done

- [x] Creating an entry updates the header's "Solde" pill without a restart
- [x] Editing an entry's amount updates the pill without a restart
- [x] Deleting an entry updates the pill without a restart
- [x] Recurring occurrences generated on opening the account update the pill without a restart
- [x] An opening-balance change from the settings modal still updates the pill (already covered by `AccountsStore.update`)
- [x] Reconciling a row does **not** refetch the account lists — it moves neither the balance nor the last-entry date
- [x] A failed refetch is toasted and does not turn a successful save into a visible error
- [x] No polling: the refresh is driven by the mutations themselves
- [x] Component tests cover create / edit / delete / generation refreshing the pill, and reconcile not refetching (`src/app/features/account/account.spec.ts`)
- [x] Store tests cover `refreshFigures` refetching, and swallowing-and-toasting a failure (`src/app/data/accounts/accounts-store.spec.ts`)

## Comments

Implemented as `AccountsStore.refreshFigures()` — a named seam the entries flow can call — rather than bare `reload()` calls, for two reasons: the entries screen has no account input to hand back so none of the CRUD methods fit, and the refresh must not propagate its failure into the save path the way `reload()` does. Refetching just the one account was considered and rejected: there is no `get_account` command, so it would mean a new Tauri command and a migration for a surface that reads both lists anyway.

`docs/agents/diagnostics.md` was added in the same change, covering how to confirm this class of bug from DevTools and where a release build's log file lives.
