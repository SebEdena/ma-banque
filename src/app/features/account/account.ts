import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBarChart3,
  lucideCalendarClock,
  lucideChevronRight,
  lucideChevronsUpDown,
  lucideCircleCheck,
  lucidePlus,
  lucideRotateCcw,
  lucideSearch,
  lucideSettings,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmDatePickerImports } from '@spartan-ng/helm/date-picker';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

import { AccountInput, parseAccountError } from '@data/accounts/accounts-api';
import { AccountsStore } from '@data/accounts/accounts-store';
import { CategoryInput, parseCategoryError } from '@data/categories/categories-api';
import { CategoriesStore } from '@data/categories/categories-store';
import { CurrencyFormatPipe } from '@core/display-settings/currency-format.pipe';
import { DisplaySettingsService } from '@core/display-settings/display-settings';
import { formatAmount, formatDate, parseFormattedDate } from '@core/display-settings/format';
import {
  ENTRY_INVALID_AMOUNT_MESSAGE,
  Entry,
  EntryInput,
  SortDirection,
  parseEntryError,
} from '@data/entries/entries-api';
import { EntriesPager, PageQuery } from '@data/entries/entries-pager';
import {
  ReconciliationApi,
  ReconciliationSummary,
  parseReconciliationError,
} from '@data/reconciliation/reconciliation-api';
import {
  RecurringRulesApi,
  generatedEntriesMessage,
  parseRecurringError,
} from '@data/recurring-rules/recurring-rules-api';
import { AccountSettingsModal } from '@features/home/account-settings-modal/account-settings-modal';
import { CategoryModal } from '@features/settings/categories/category-modal/category-modal';
import { formatAmountInput } from '@shared/amount-input/amount-input';
import { ConfirmDialog } from '@shared/confirm-dialog/confirm-dialog';
import { parseIsoDate, todayIso, toIsoDate } from '@shared/iso-date/iso-date';
import { provideCatalogIcons } from '@shared/pickers/icon-catalog';
import { EntryDraft, EntryForm, EntryFormField } from './entry-form/entry-form';
import { EntryRow } from './entry-row/entry-row';
import { ReconciliationPanel } from './reconciliation-panel/reconciliation-panel';
import { RecurringRulesModal } from './recurring-rules-modal/recurring-rules-modal';
import { RowCategory, SYSTEM_CATEGORY, UNCATEGORIZED } from './row-category';

/** Rows left below the viewport before the next page is requested. */
const PREFETCH_MARGIN = 20;

/** Row height in pixels, fixed so CDK Virtual Scroll can size the scrollbar. */
const ROW_HEIGHT = 54;

/** Which row the inline form is open on: the creation row, or an entry's id. */
type EditTarget = 'new' | number;

/**
 * The row column a click landed in, by the testid of the element it happened
 * over, so the form that replaces the row opens on the matching field. Zones
 * outside this map (the description line, the row's own padding) fall back to
 * the label, which is also what the keyboard path gets.
 */
const FIELD_BY_ZONE: Readonly<Record<string, EntryFormField>> = {
  'entry-date': 'date',
  'entry-category': 'category',
  'entry-label': 'label',
  'entry-amount': 'amount',
};

/** Which field `startEdit` should hand the form, given the click that opened it. */
function clickedField(event: Event | undefined): EntryFormField {
  const target = event?.target;
  if (!(target instanceof Element)) {
    return 'label';
  }
  const zone = target.closest('[data-testid]')?.getAttribute('data-testid') ?? '';
  return FIELD_BY_ZONE[zone] ?? 'label';
}

function emptyDraft(): EntryDraft {
  return {
    label: '',
    description: '',
    date: todayIso(),
    categoryId: null,
    amount: '',
  };
}

/**
 * The account entries screen (business requirements §4.3): the account's
 * register as a virtual-scrolled list, most-recent-first by default, with a
 * date-range filter, a reverse-order control, jump-to-date, inline
 * creation/editing, deletion and the per-row reconciled toggle.
 *
 * The container of the screen: it owns the editing/draft UI state and
 * delegates a row's markup to the presentational `EntryRow`/`EntryForm`.
 * The paging and CRUD calls themselves live in `EntriesPager` (component-
 * scoped, see `providers` below — this account's entries aren't shared with
 * any other surface) and `CategoriesStore` (a singleton, shared with the
 * Settings category list).
 */
@Component({
  selector: 'app-account',
  imports: [
    RouterLink,
    NgIcon,
    ScrollingModule,
    CurrencyFormatPipe,
    ConfirmDialog,
    CategoryModal,
    AccountSettingsModal,
    EntryRow,
    EntryForm,
    ReconciliationPanel,
    RecurringRulesModal,
    ...HlmDatePickerImports,
    ...HlmTooltipImports,
  ],
  templateUrl: './account.html',
  styleUrls: ['./account.css', './accent.css'],
  providers: [
    EntriesPager,
    provideCatalogIcons(),
    provideIcons({
      lucideBarChart3,
      lucideCalendarClock,
      lucideChevronRight,
      lucideChevronsUpDown,
      lucideCircleCheck,
      lucidePlus,
      lucideRotateCcw,
      lucideSearch,
      lucideSettings,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account {
  private readonly accountsStore = inject(AccountsStore);
  private readonly categoriesStore = inject(CategoriesStore);
  private readonly pager = inject(EntriesPager);
  private readonly reconciliationApi = inject(ReconciliationApi);
  private readonly recurringRulesApi = inject(RecurringRulesApi);

  protected readonly displaySettings = inject(DisplaySettingsService);

  /** Only for `afterNextRender` outside the constructor — see `refreshInPlace`. */
  private readonly injector = inject(Injector);

  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  readonly accountId = input.required({ transform: numberAttribute });

  protected readonly account = computed(
    () =>
      [...this.accountsStore.active(), ...this.accountsStore.archived()].find(
        (candidate) => candidate.id === this.accountId(),
      ) ?? null,
  );

  protected readonly sort = signal<SortDirection>('DESC');
  protected readonly from = signal<string | null>(null);
  protected readonly to = signal<string | null>(null);
  protected readonly jumpTarget = signal('');

  /**
   * The reconciliation panel's disclosure state. Starts closed on every entry
   * to the screen and is never persisted (`docs/spec/08-reconciliation.md`).
   */
  protected readonly panelOpen = signal(false);

  /**
   * The panel checkbox's own value, kept even while the panel is closed.
   * `true` ("Inclure lignes pointées") is the default — reconciled entries
   * stay visible until the user unticks it to narrow down to the
   * still-unreconciled ones.
   */
  protected readonly includeReconciled = signal(true);

  /**
   * The filter as the query actually sees it — `true` here means "hide
   * reconciled entries", the inverse of `includeReconciled`. Collapsing the
   * panel disables the filter's effect whatever the checkbox says —
   * expressed here as one expression rather than as a flag some close
   * handler must remember to reset.
   */
  protected readonly filterUnreconciled = computed(
    () => this.panelOpen() && !this.includeReconciled(),
  );

  /** The panel's figures, fetched when it opens and after anything that moves them. */
  protected readonly summary = signal<ReconciliationSummary | null>(null);

  protected readonly entries = this.pager.entries;
  protected readonly hasMore = this.pager.hasMore;
  protected readonly loading = this.pager.loading;
  protected readonly filtersActive = computed(() => this.from() !== null || this.to() !== null);

  protected readonly fromDate = computed(() => {
    const value = this.from();
    return value !== null ? parseIsoDate(value) : undefined;
  });

  protected readonly toDate = computed(() => {
    const value = this.to();
    return value !== null ? parseIsoDate(value) : undefined;
  });

  protected readonly jumpDate = computed(() => {
    const value = this.jumpTarget();
    return value !== '' ? parseIsoDate(value) : undefined;
  });

  protected readonly formatFilterDate = computed(() => {
    const format = this.displaySettings.dateFormat();
    return (date: Date): string => formatDate(date, format);
  });

  /** Typing/edit format matches the display format — no surprise reformat on focus. */
  protected readonly parseFilterDate = (value: string): Date | null =>
    parseFormattedDate(value, this.displaySettings.dateFormat());

  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly trackById = (_index: number, entry: Entry): number => entry.id;

  protected readonly categories = this.categoriesStore.categories;
  private readonly categoriesById = computed(
    () => new Map(this.categories().map((category) => [category.id, category])),
  );

  /** The row the inline form is open on, or `null` when the list is idle. */
  protected readonly editing = signal<EditTarget | null>(null);
  protected readonly saving = signal(false);
  protected readonly confirmingDelete = signal<Entry | null>(null);

  /** Whether the account's recurring rules modal is open over the register. */
  protected readonly rulesOpen = signal(false);

  /** Whether the account settings modal is open — always in edit mode from this screen. */
  protected readonly editingAccount = signal(false);
  protected readonly savingAccount = signal(false);

  /** Whether the quick-create category modal is open over the form. */
  protected readonly creatingCategory = signal(false);
  protected readonly savingCategory = signal(false);

  /** What the open form edits — see `EntryDraft` for why the amount is text. */
  protected readonly draft = signal<EntryDraft>(emptyDraft());

  /** Which field the form about to open should focus — see `clickedField`. */
  protected readonly focusField = signal<EntryFormField>('label');

  /**
   * The reconciled flag while creating. Not part of the draft: on an
   * existing entry the form's checkbox goes straight to `set_reconciled`,
   * and only the creation row has a flag left to save.
   */
  protected readonly draftReconciled = signal(false);

  /**
   * The in-flight (or settled) `openAccount` call per account, so the filter
   * and sort controls — which re-run the effect below — don't ask the backend
   * to generate again for an account it has already brought up to today.
   *
   * Keyed by the day it ran for, not just the account: this app has no
   * tray/background mode, but a window left open across midnight must not
   * keep replaying yesterday's promise and silently skip today's occurrences
   * until the next restart.
   */
  private readonly generation = new Map<number, { date: string; pending: Promise<void> }>();

  constructor() {
    effect(() => {
      const query = this.query();
      this.editing.set(null);
      void this.generateThenReload(query);
    });

    /**
     * The panel belongs to the account it was opened on: its summary is
     * fetched per account, and only `togglePanel` fetches it. Closing the
     * panel when `accountId` changes keeps a component the router reused
     * across a route-parameter change from showing the previous account's
     * figures. Unreachable today — account-to-account navigation goes
     * through the home screen, which destroys this component — but the
     * coupling is invisible from the call site that would introduce it.
     *
     * Keyed on `accountId` alone, deliberately: the register's effect above
     * reads `query()`, which folds in `filterUnreconciled` and so depends on
     * `panelOpen`. Resetting from there would write a signal that effect
     * reads.
     */
    effect(() => {
      this.accountId();
      this.panelOpen.set(false);
      this.summary.set(null);
    });
  }

  /**
   * Generation runs before the register's first read, so the entries it
   * writes are in the page the screen renders rather than appearing on the
   * next reload. A failure is toasted and the register still loads: not
   * knowing today's rent must not make the account unreadable.
   */
  private async generateThenReload(query: PageQuery): Promise<void> {
    await this.generateDue(query.accountId);
    await this.pager.reload(query);
  }

  private generateDue(accountId: number): Promise<void> {
    const today = todayIso();
    const cached = this.generation.get(accountId);
    const pending =
      cached?.date === today
        ? cached.pending
        : this.recurringRulesApi.openAccount(accountId).then(
            (count) => {
              if (count > 0) {
                toast.info(generatedEntriesMessage(count));
                void this.accountsStore.refreshFigures();
                // Occurrences land unreconciled, so they move the panel's
                // unreconciled count — which is also what disables its
                // filter checkbox. Reached from `onRulesClosed` with the
                // panel already open; on the screen's first load there is
                // no open panel for this to cost a round trip.
                void this.refreshSummaryIfOpen();
              }
            },
            (error: unknown) => {
              toast.error(parseRecurringError(error));
            },
          );

    this.generation.set(accountId, { date: today, pending });
    return pending;
  }

  /**
   * A rule the user just created backfills the occurrences it has missed,
   * but only a generation run writes them. Dropping the cached promise makes
   * the next run actually reach the backend, so those entries land in the
   * register the modal was covering instead of waiting for a revisit.
   */
  protected onRulesClosed(): void {
    this.rulesOpen.set(false);
    this.generation.delete(this.accountId());
    void this.generateThenReload(this.query());
  }

  /**
   * Opens or closes the panel. Opening asks for the figures but leaves the
   * checkbox as the user last set it — already-reconciled entries stay
   * visible until the user opts into the filter (`docs/spec/08-reconciliation.md`);
   * closing leaves the checkbox alone too, since `filterUnreconciled` already
   * makes it inert.
   */
  /**
   * Saves what the settings modal found valid. Opened only from this screen's
   * "Paramètres" button, so it's always editing the current account — never
   * creation — hence a plain `update`, not `AccountSettingsModal`'s usual
   * create-vs-edit branch (`Home`'s `onAccountSubmitted`).
   */
  protected async onAccountSubmitted(input: AccountInput): Promise<void> {
    this.savingAccount.set(true);
    try {
      await this.accountsStore.update(this.accountId(), input);
      this.editingAccount.set(false);
      // `update_account` rewrites the opening-balance system entry, so the
      // register's own first row and the panel's reconciled balance — which
      // counts that entry whether or not it is ticked, per
      // `infra::entry::sum_reconciled_up_to`'s `is_system = 1` — both moved.
      // The header pill needs nothing here: `AccountsStore.update` reloads.
      void this.refreshInPlace();
      void this.refreshSummaryIfOpen();
    } catch (error) {
      toast.error(parseAccountError(error));
    } finally {
      this.savingAccount.set(false);
    }
  }

  protected togglePanel(): void {
    const opening = !this.panelOpen();
    this.panelOpen.set(opening);
    if (opening) {
      void this.refreshSummary();
    }
  }

  protected async onBankBalanceChanged(amount: number): Promise<void> {
    await this.storeSummary(() => this.reconciliationApi.setBankBalance(this.accountId(), amount));
  }

  protected async onStatementDateChanged(date: string): Promise<void> {
    await this.storeSummary(() => this.reconciliationApi.setStatementDate(this.accountId(), date));
  }

  private refreshSummary(): Promise<void> {
    return this.storeSummary(() => this.reconciliationApi.summary(this.accountId()));
  }

  /**
   * Every entry mutation moves the panel's figures: an amount edit or a
   * deletion changes the reconciled balance when the row is ticked, and a
   * creation or deletion changes the unreconciled count either way. The
   * account's own balance gets the same treatment through
   * `AccountsStore.refreshFigures`.
   *
   * Skipped while the panel is closed, since `togglePanel` fetches the
   * summary on the way open — a closed panel has nothing to go stale.
   */
  private refreshSummaryIfOpen(): Promise<void> {
    return this.panelOpen() ? this.refreshSummary() : Promise.resolve();
  }

  /** Every reconciliation command answers with the recomputed summary. */
  private async storeSummary(call: () => Promise<ReconciliationSummary>): Promise<void> {
    try {
      this.summary.set(await call());
    } catch (error) {
      toast.error(parseReconciliationError(error));
    }
  }

  protected toggleSort(): void {
    this.sort.update((sort) => (sort === 'DESC' ? 'ASC' : 'DESC'));
  }

  protected onFromChange(date: Date | null): void {
    this.from.set(date ? toIsoDate(date) : null);
  }

  protected onToChange(date: Date | null): void {
    this.to.set(date ? toIsoDate(date) : null);
  }

  protected onJumpChange(date: Date | null): void {
    this.jumpTarget.set(date ? toIsoDate(date) : '');
  }

  protected resetFilters(): void {
    this.from.set(null);
    this.to.set(null);
    this.jumpTarget.set('');
  }

  /** Requests the next page once the viewport is within a page's end. */
  protected onScrolledIndex(index: number): void {
    if (index + PREFETCH_MARGIN < this.entries().length) {
      return;
    }
    void this.pager.loadMore(this.query());
  }

  /** Loads forward until the target date is in the buffer, then scrolls to it. */
  protected async jumpToDate(): Promise<void> {
    const target = this.jumpTarget();
    if (target === '') {
      return;
    }

    const index = await this.pager.jumpTo(this.query(), target);
    if (index !== -1) {
      this.viewport()?.scrollToIndex(index, 'smooth');
    }
  }

  /**
   * Refetches the buffered range after a write and leaves the viewport where
   * the user left it. A save can move or hide its row (a changed date
   * re-sorts, a ticked box can fall out of the unreconciled filter), so the
   * pages have to come from the backend again — but a plain `reload` would
   * drop to page 0 and clamp anyone scrolled past it back to the top, which
   * is the bug this exists to avoid.
   *
   * The offset is read before the refetch and reapplied after the next
   * render: the viewport only knows the new content height once the refreshed
   * buffer is rendered, and scrolling to an offset taller than the content
   * silently clamps.
   */
  private async refreshInPlace(): Promise<void> {
    const viewport = this.viewport();
    const offset = viewport?.measureScrollOffset() ?? 0;

    await this.pager.refresh(this.query());

    if (viewport === undefined || offset === 0) {
      return;
    }
    afterNextRender(() => viewport.scrollToOffset(offset), { injector: this.injector });
  }

  /** Opens the creation row at the top of the list, on an empty draft. */
  protected startCreate(): void {
    this.resetDraft();
    this.focusField.set('label');
    this.editing.set('new');
  }

  /** Turns an existing row into the inline form; system entries stay read-only. */
  protected startEdit(entry: Entry, event?: Event): void {
    if (entry.is_system || this.editing() === entry.id) {
      return;
    }

    this.resetDraft();
    this.focusField.set(clickedField(event));
    this.draft.set({
      label: entry.label,
      description: entry.description,
      date: entry.date,
      categoryId: entry.category_id,
      amount: formatAmountInput(entry.amount),
    });
    this.editing.set(entry.id);
  }

  protected cancelEdit(): void {
    this.editing.set(null);
  }

  /**
   * Saves what the quick-create modal found valid, then selects the created
   * category on the row straight away. `CategoryModal` only validates and
   * builds the input (presentational); this container owns the backend call,
   * same split as `EntryForm`/`Account` for the entry itself. The list is
   * already up to date once this resolves — `CategoriesStore.create`
   * refetches before this handler continues.
   */
  protected async onCategorySubmitted(input: CategoryInput): Promise<void> {
    this.savingCategory.set(true);
    try {
      const category = await this.categoriesStore.create(input);
      this.creatingCategory.set(false);
      this.draft.update((draft) => ({ ...draft, categoryId: category.id }));
    } catch (error) {
      toast.error(parseCategoryError(error));
    } finally {
      this.savingCategory.set(false);
    }
  }

  /**
   * The unreadable-amount toast `docs/spec/06-entries.md` asks for. The form
   * raises the inline half itself, off its own schema.
   */
  protected rejectAmount(): void {
    toast.error(ENTRY_INVALID_AMOUNT_MESSAGE);
  }

  /**
   * Saves a draft the form has already found valid — it hands over the amount
   * it parsed, so what counts as saveable is stated in one place only.
   */
  protected async save(amount: number): Promise<void> {
    const target = this.editing();
    if (target === null || this.saving()) {
      return;
    }

    const draft = this.draft();
    const input: EntryInput = {
      label: draft.label.trim(),
      category_id: draft.categoryId,
      date: draft.date,
      amount,
      description: draft.description.trim(),
    };

    this.saving.set(true);
    try {
      const saved =
        target === 'new'
          ? await this.pager.createEntry(this.accountId(), input)
          : await this.pager.updateEntry(target, input);

      // The row exists from here on, so the form closes before the checkbox
      // call: a failure there must not leave it open on an entry that saving
      // again would duplicate. `create_entry` doesn't take the flag — the
      // creation row's checkbox goes through the row toggle's command.
      this.editing.set(null);
      if (target === 'new' && this.draftReconciled()) {
        await this.pager.setReconciled(saved.id, true);
      }
    } catch (error) {
      toast.error(parseEntryError(error));
    } finally {
      this.saving.set(false);
      void this.refreshInPlace();
      // The header's "Solde" pill and the home screen's cards read the
      // account list, which Rust derives from the register on every read —
      // so a saved entry leaves both stale until this refetch.
      void this.accountsStore.refreshFigures();
      void this.refreshSummaryIfOpen();
    }
  }

  /**
   * Toggles an existing entry's reconciled flag on its own, independent of
   * whether the row is being edited. `EntriesPager` patches the one row
   * rather than refetching, so the list doesn't jump under the pointer — but
   * with the filter on, the row no longer matches the predicate the list
   * claims to obey, so that page is reloaded instead. Either way the panel's
   * figures just moved, so they are refetched too.
   *
   * The account list is deliberately *not* refetched here: reconciling an
   * entry changes neither the balance (the signed sum of every entry,
   * reconciled or not) nor its last-entry date, which is all the header pill
   * and the home cards show. Only the panel's reconciled balance moves, and
   * that comes from `refreshSummary`.
   */
  protected async toggleReconciled(entry: Entry): Promise<void> {
    try {
      await this.pager.setReconciled(entry.id, !entry.reconciled);
      if (this.filterUnreconciled()) {
        await this.refreshInPlace();
      }
    } catch (error) {
      toast.error(parseEntryError(error));
    }

    void this.refreshSummaryIfOpen();
  }

  protected async confirmDelete(): Promise<void> {
    const entry = this.confirmingDelete();
    if (entry === null) {
      return;
    }

    this.confirmingDelete.set(null);
    try {
      await this.pager.deleteEntry(entry.id);
      this.editing.set(null);
      void this.refreshInPlace();
      void this.accountsStore.refreshFigures();
      void this.refreshSummaryIfOpen();
    } catch (error) {
      toast.error(parseEntryError(error));
    }
  }

  /**
   * What a screen reader hears when a row takes focus. The row is a bare
   * focusable `div` (see the template comment for why it isn't a button), so
   * without this its children are announced as loose, unlabelled text. The
   * reconciled flag and the locked state are deliberately left out: the
   * reconcile control announces its own checked state, and the lock glyphs
   * carry their own labels.
   */
  protected rowLabel(entry: Entry): string {
    const date = formatDate(parseIsoDate(entry.date), this.displaySettings.dateFormat());
    const amount = formatAmount(entry.amount, this.displaySettings.currencyFormat());
    const label = entry.is_system ? 'Solde de départ' : entry.label;
    return [date, this.categoryOf(entry).name, label, amount].join(', ');
  }

  /**
   * How many rows the list claims to hold. Virtual scrolling renders a window
   * rather than the whole list, so each row has to state its position — and
   * while more pages are still to come the total is genuinely unknown, which
   * is what `-1` means to ARIA.
   */
  protected readonly rowSetSize = computed(() => (this.hasMore() ? -1 : this.entries().length));

  protected categoryOf(entry: Entry): RowCategory {
    if (entry.is_system) {
      return SYSTEM_CATEGORY;
    }
    if (entry.category_id === null) {
      return UNCATEGORIZED;
    }
    return this.categoriesById().get(entry.category_id) ?? UNCATEGORIZED;
  }

  private resetDraft(): void {
    this.draft.set(emptyDraft());
    this.draftReconciled.set(false);
  }

  private query(): PageQuery {
    return {
      accountId: this.accountId(),
      sort: this.sort(),
      from: this.from(),
      to: this.to(),
      unreconciledOnly: this.filterUnreconciled(),
    };
  }
}
