import { Service, inject, signal } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';

import {
  Entry,
  EntriesApi,
  EntryInput,
  EntryPage,
  SortDirection,
  parseEntryError,
} from './entries-api';

/** How many entries a page request asks for — see `Account`'s own constant for why. */
const PAGE_SIZE = 50;

/** Everything a `list_entries` page request depends on besides its offset. */
export interface PageQuery {
  accountId: number;
  sort: SortDirection;
  from: string | null;
  to: string | null;
  /**
   * Narrows the page to unticked entries (the system entry is exempt). The
   * reconciliation panel's checkbox, and only ever true while that panel is
   * open — `Account` owns the coupling.
   */
  unreconciledOnly: boolean;
}

/**
 * The paginated, filterable entry buffer for one account (business
 * requirements §4.3): owns the fetch/page/reload machinery behind the
 * entries screen, so the component is left with editing/draft UI state only.
 *
 * Not a singleton like `AccountsStore` — nothing else on screen needs this
 * account's entries, so `autoProvided: false` keeps it out of the root
 * injector and it's provided per `Account` instance instead (see that
 * component's `providers`).
 *
 * Pages are appended to one buffer that always starts at offset 0, because
 * CDK Virtual Scroll renders a single array: a page starting further in
 * would have nothing to sit behind it. `jumpTo` therefore loads forward
 * rather than using `list_entries`' `jump_to_date` shortcut, which returns a
 * page without saying which offset it came from.
 */
@Service({ autoProvided: false })
export class EntriesPager {
  private readonly entriesApi = inject(EntriesApi);

  private readonly entriesSignal = signal<Entry[]>([]);
  private readonly hasMoreSignal = signal(false);
  private readonly loadingSignal = signal(false);

  readonly entries = this.entriesSignal.asReadonly();
  readonly hasMore = this.hasMoreSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();

  /**
   * Bumped on every `reload`, so a page that arrives after the query moved
   * on is discarded instead of appended to the wrong list.
   */
  private generation = 0;

  /** Drops the buffer and refetches it from the top — what a filter/sort/account change does. */
  async reload(query: PageQuery): Promise<void> {
    this.generation += 1;
    this.entriesSignal.set([]);
    this.hasMoreSignal.set(false);
    await this.fetchPage(this.generation, query, 0);
  }

  /**
   * Refetches every page the buffer currently holds and swaps the lot in at
   * once — what a save, a delete or a filtered-out reconcile does.
   *
   * `reload` would be wrong there: it empties the buffer and refetches page 0
   * only, so a user who had scrolled past the first page loses every page
   * behind them, the virtual viewport collapses to `PAGE_SIZE` rows and the
   * browser clamps their scroll offset back to the top. Refetching the same
   * range keeps both their pages and (with `Account` restoring the offset)
   * their position, while still letting the backend re-sort: an edited date
   * can move the row, and a filter can drop it entirely, so patching the one
   * row in place isn't enough.
   *
   * The buffer is left untouched until the last page lands, so the list never
   * shrinks mid-refresh — a shorter list is exactly what clamps the offset.
   */
  async refresh(query: PageQuery): Promise<void> {
    const buffered = this.entriesSignal().length;
    if (buffered === 0) {
      return this.reload(query);
    }

    this.generation += 1;
    const generation = this.generation;
    this.loadingSignal.set(true);
    try {
      const refreshed: Entry[] = [];
      let hasMore = false;

      for (let offset = 0; offset < buffered; offset += PAGE_SIZE) {
        const page = await this.requestPage(query, offset);
        if (generation !== this.generation) {
          return;
        }
        refreshed.push(...page.entries);
        hasMore = page.has_more;
        if (!hasMore) {
          break;
        }
      }

      this.entriesSignal.set(refreshed);
      this.hasMoreSignal.set(hasMore);
    } catch (error) {
      toast.error(parseEntryError(error));
    } finally {
      if (generation === this.generation) {
        this.loadingSignal.set(false);
      }
    }
  }

  /** Requests the next page and appends it, once the viewport is close to the buffer's end. */
  async loadMore(query: PageQuery): Promise<void> {
    if (this.loadingSignal() || !this.hasMoreSignal()) {
      return;
    }
    await this.fetchPage(this.generation, query, this.entriesSignal().length);
  }

  /**
   * Loads forward until the buffer holds the entry the target date anchors
   * on, then returns its index — or `-1` if the buffer ran out first. The
   * anchor mirrors `offset_for_date`: the first entry at or before the
   * target most-recent-first, the first at or after it oldest-first.
   */
  async jumpTo(query: PageQuery, target: string): Promise<number> {
    while (this.anchorIndex(query.sort, target) === -1 && this.hasMoreSignal()) {
      const before = this.entriesSignal().length;
      await this.loadMore(query);
      if (this.entriesSignal().length === before) {
        break;
      }
    }
    return this.anchorIndex(query.sort, target);
  }

  createEntry(accountId: number, input: EntryInput): Promise<Entry> {
    return this.entriesApi.createEntry(accountId, input);
  }

  updateEntry(id: number, input: EntryInput): Promise<Entry> {
    return this.entriesApi.updateEntry(id, input);
  }

  deleteEntry(id: number): Promise<void> {
    return this.entriesApi.deleteEntry(id);
  }

  /**
   * Toggles reconciliation and patches the buffered row in place, so the
   * list doesn't jump under the pointer — no full `reload` needed.
   */
  async setReconciled(id: number, reconciled: boolean): Promise<Entry> {
    const updated = await this.entriesApi.setReconciled(id, reconciled);
    this.entriesSignal.update((current) =>
      current.map((candidate) => (candidate.id === updated.id ? updated : candidate)),
    );
    return updated;
  }

  private anchorIndex(sort: SortDirection, target: string): number {
    return this.entriesSignal().findIndex((entry) =>
      sort === 'DESC' ? entry.date <= target : entry.date >= target,
    );
  }

  /** One `list_entries` request — the only place the query is put on the wire. */
  private requestPage(query: PageQuery, offset: number): Promise<EntryPage> {
    return this.entriesApi.listEntries(query.accountId, {
      from: query.from,
      to: query.to,
      unreconciled_only: query.unreconciledOnly,
      sort: query.sort,
      page_size: PAGE_SIZE,
      offset,
      jump_to_date: null,
    });
  }

  private async fetchPage(generation: number, query: PageQuery, offset: number): Promise<void> {
    this.loadingSignal.set(true);
    try {
      const page = await this.requestPage(query, offset);

      if (generation !== this.generation) {
        return;
      }

      this.entriesSignal.update((current) =>
        offset === 0 ? page.entries : [...current, ...page.entries],
      );
      this.hasMoreSignal.set(page.has_more);
    } catch (error) {
      toast.error(parseEntryError(error));
    } finally {
      if (generation === this.generation) {
        this.loadingSignal.set(false);
      }
    }
  }
}
