import { inject } from '@angular/core';

import { EntriesApi, Entry } from '@data/entries/entries-api';
import { ReconciliationApi, ReconciliationSummary } from './reconciliation-api';

/** What an account has stored before the panel is ever used: nothing. */
interface StoredSettings {
  statement_date: string | null;
  bank_balance: number | null;
}

/**
 * In-memory stand-in for `ReconciliationApi`, activated by `--configuration
 * mock` (see `src/app/app.config.ts`) so the panel can be exercised in a
 * plain browser via `npm run start:mock`. Both values start `null`, as they
 * do for a real account that predates the feature, so the set-a-statement-date
 * prompt is what the panel opens on.
 *
 * The derived figures are summed over whatever `EntriesApi` currently holds —
 * under `--configuration mock` that is the same `InMemoryEntriesApi` instance
 * the register writes to, so ticking a row moves the reconciled balance here
 * exactly as `sum_reconciled_up_to` does in Rust. A standing constant was
 * tried first and made the panel look broken: no tick, edit or deletion ever
 * changed the figure.
 */
export class InMemoryReconciliationApi implements ReconciliationApi {
  private readonly entriesApi = inject(EntriesApi);

  private readonly settings = new Map<number, StoredSettings>();

  summary(accountId: number): Promise<ReconciliationSummary> {
    return this.summaryFor(accountId);
  }

  setBankBalance(accountId: number, amount: number): Promise<ReconciliationSummary> {
    this.settingsFor(accountId).bank_balance = amount;
    return this.summaryFor(accountId);
  }

  setStatementDate(accountId: number, date: string): Promise<ReconciliationSummary> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Promise.reject({ kind: 'InvalidDate', message: date });
    }
    this.settingsFor(accountId).statement_date = date;
    return this.summaryFor(accountId);
  }

  private async summaryFor(accountId: number): Promise<ReconciliationSummary> {
    const { statement_date, bank_balance } = this.settingsFor(accountId);
    const entries = await this.allEntries(accountId);

    const reconciled_balance =
      statement_date === null ? null : this.sumReconciledUpTo(entries, statement_date);
    const delta =
      bank_balance === null || reconciled_balance === null
        ? null
        : this.round(bank_balance - reconciled_balance);

    return {
      statement_date,
      bank_balance,
      reconciled_balance,
      delta,
      is_balanced: delta === 0,
      unreconciled_count: entries.filter((entry) => !entry.reconciled && !entry.is_system).length,
    };
  }

  /**
   * The system entry counts towards the reconciled balance whether or not it
   * is ticked — it is the opening balance the statement already includes,
   * matching the `reconciled = 1 OR is_system = 1` in
   * `infra::entry::sum_reconciled_up_to`.
   */
  private sumReconciledUpTo(entries: Entry[], statementDate: string): number {
    return this.round(
      entries
        .filter((entry) => (entry.reconciled || entry.is_system) && entry.date <= statementDate)
        .reduce((total, entry) => total + entry.amount, 0),
    );
  }

  /** Cents are the unit of record in Rust; this keeps the float sum off-screen. */
  private round(amount: number): number {
    return Math.round(amount * 100) / 100;
  }

  /**
   * One oversized page rather than a store the two mocks share: reading
   * through the public contract keeps this stand-in honest about what the
   * real backend exposes, and the seeded register is a few hundred rows.
   */
  private async allEntries(accountId: number): Promise<Entry[]> {
    const page = await this.entriesApi.listEntries(accountId, {
      from: null,
      to: null,
      unreconciled_only: false,
      sort: 'ASC',
      page_size: 100_000,
      offset: 0,
      jump_to_date: null,
    });
    return page.entries;
  }

  private settingsFor(accountId: number): StoredSettings {
    const existing = this.settings.get(accountId);
    if (existing) {
      return existing;
    }
    const created: StoredSettings = { statement_date: null, bank_balance: null };
    this.settings.set(accountId, created);
    return created;
  }
}
