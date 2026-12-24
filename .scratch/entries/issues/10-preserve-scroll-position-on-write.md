# 07 — Keep the register's scroll position when an entry is written

**What to build:** Saving, deleting or (under the unreconciled filter) ticking an entry leaves the register where the user was reading, instead of throwing them back to the top of the list.

Root cause: `Account.save()`, `confirmDelete()` and `toggleReconciled()` all ended on `EntriesPager.reload()`, which empties the buffer and refetches page 0 only (`PAGE_SIZE = 50`). A user scrolled past row 50 lost every page behind them, so the `cdk-virtual-scroll-viewport` collapsed to 50 rows and the browser clamped their scroll offset to the top.

**Blocked by:** None — can start immediately

**Status:** done

- [x] Saving an entry from the inline form leaves the viewport at the offset it was at
- [x] Deleting an entry leaves the viewport at the offset it was at
- [x] Ticking an entry while the "unreconciled only" filter is on leaves the viewport at the offset it was at
- [x] Pages loaded beyond page 0 are refetched rather than dropped, so the list keeps its length and the user can keep scrolling down
- [x] A new entry dated at the top of the list is in the buffer afterwards, without the viewport being yanked up to it
- [x] A filter, sort or account change still resets the list to page 0 and the top of the viewport
- [x] A write landing while a filter/sort change is in flight is discarded by `EntriesPager`'s generation guard, leaving the newer query in charge
- [x] Unit tests cover: scroll offset preserved across a save and a delete, buffered pages beyond page 0 kept, a filter change still resetting to the top, and the refresh/reload generation race
- [x] `docs/spec/06-entries.md` states the scroll-retention behaviour

## Comments

Implemented as `EntriesPager.refresh(query)` (refetch the buffered range, swap it in once every page has landed) plus `Account.refreshInPlace()` (read `measureScrollOffset()` before, reapply it in `afterNextRender` once the refreshed buffer is rendered). Patching the saved row into the buffer in place was the alternative; rejected because an edited date re-sorts the row and the unreconciled filter can drop it, so the backend has to re-rank the range anyway.
