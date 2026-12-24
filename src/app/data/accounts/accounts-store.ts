import { Service, inject, signal } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';

import { Account, AccountInput, AccountsApi, parseAccountError } from './accounts-api';

/**
 * Signal-backed source of truth for the account lists, shared by every
 * surface that shows them — the home screen's cards and the sidebar's
 * account rail today. Both read the same signals rather than fetching
 * independently, which is what keeps the two navigation surfaces from ever
 * disagreeing (`docs/spec/03-accounts.md`, user story 20).
 *
 * Mutations go through here too, so a change made on one surface is
 * reflected on the other without either knowing the other exists.
 */
@Service()
export class AccountsStore {
  private readonly accountsApi = inject(AccountsApi);

  private readonly activeSignal = signal<Account[]>([]);
  private readonly archivedSignal = signal<Account[]>([]);

  readonly active = this.activeSignal.asReadonly();
  readonly archived = this.archivedSignal.asReadonly();

  /**
   * Resolves once the initial load has settled, success or failure — exposed
   * so callers (and tests) can wait deterministically rather than guessing
   * how many microtasks the internal promise chain takes, matching
   * `DisplaySettingsService.loaded`.
   */
  readonly loaded: Promise<void>;

  constructor() {
    this.loaded = this.reload().catch((error: unknown) => {
      console.error('failed to load accounts', error);
      toast.error(parseAccountError(error));
    });
  }

  /** Refetches both lists. Rejects with the raw `AccountError` for the caller to toast. */
  async reload(): Promise<void> {
    const [active, archived] = await Promise.all([
      this.accountsApi.listActiveAccounts(),
      this.accountsApi.listArchivedAccounts(),
    ]);

    this.activeSignal.set(active);
    this.archivedSignal.set(archived);
  }

  /**
   * Re-reads the lists after something *outside* this store moved an
   * account's derived figures — the balance and last-entry date Rust
   * recomputes from the register on every read. The entries screen owns
   * those mutations (create/update/delete, recurring-entry generation) and
   * has no account input to hand back, so it calls this instead of one of
   * the CRUD methods.
   *
   * Unlike `reload`, a failure here is toasted rather than propagated:
   * stale figures must not turn a save that actually succeeded into an
   * error the user reads as a failed save.
   */
  async refreshFigures(): Promise<void> {
    try {
      await this.reload();
    } catch (error) {
      console.error('failed to refresh account figures', error);
      toast.error(parseAccountError(error));
    }
  }

  async create(input: AccountInput): Promise<Account> {
    const created = await this.accountsApi.createAccount(input);
    await this.reload();
    return created;
  }

  async update(id: number, input: AccountInput): Promise<Account> {
    const updated = await this.accountsApi.updateAccount(id, input);
    await this.reload();
    return updated;
  }

  async archive(id: number): Promise<void> {
    await this.accountsApi.archiveAccount(id);
    await this.reload();
  }

  async unarchive(id: number): Promise<void> {
    await this.accountsApi.unarchiveAccount(id);
    await this.reload();
  }

  /**
   * Permanently removes an account. Rust refuses this for any account with
   * entries beyond its opening balance, so the rejection is the guard — the
   * caller only has to surface it.
   */
  async delete(id: number): Promise<void> {
    await this.accountsApi.deleteAccount(id);
    await this.reload();
  }
}
