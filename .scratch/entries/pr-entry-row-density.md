# feat(entries): scale the register row to 0.75x

The account register's row drops from 66px to 50px. Height alone would have
squashed it, so the row's typography, control sizes, column widths, gap and
padding all scale by the same 0.75 factor — and so does the inline edit form,
which has to keep fitting inside the shorter row.

## How to see it

```sh
git switch main                   && npm run start:mock   # before
git switch feat/entry-row-density && npm run start:mock   # after
```

Open any account; the register is the list under the filter bar. Click a row to
check the inline form, and "Nouvelle écriture" to check the creation row.

## Before / after

### Row shell — `account.ts`, `account.html`

| What                                    | Before      | After       |
| --------------------------------------- | ----------- | ----------- |
| `ROW_HEIGHT` (virtual-scroll item size) | `66`        | `50`        |
| Row horizontal padding                  | `px-5`      | `px-4`      |
| Row column gap                          | `gap-4`     | `gap-3`     |
| Creation row padding                    | `px-5 py-3` | `px-4 py-2` |
| Creation row gap                        | `gap-4`     | `gap-3`     |

### Read-only row — `entry-row/entry-row.html`

| What                                           | Before                         | After                          |
| ---------------------------------------------- | ------------------------------ | ------------------------------ |
| Reconcile box / system lock box                | `size-7` (28px), `rounded-lg`  | `size-[21px]`, `rounded-[7px]` |
| Check / lock icon in that box                  | `size="14"`                    | `size="11"`                    |
| Reconcile hit area (negative margin + padding) | `-ml-5 -mr-2 pl-5 pr-2`        | `-ml-4 -mr-1.5 pl-4 pr-1.5`    |
| Date column                                    | `w-[116px]`, `text-[13px]`     | `w-[87px]`, `text-[10px]`      |
| Category column                                | `w-[170px]`, `gap-2.5`         | `w-[128px]`, `gap-2`           |
| Category swatch                                | `size-[30px]`, `rounded-[9px]` | `size-[22px]`, `rounded-[7px]` |
| Category icon                                  | `size="15"`                    | `size="11"`                    |
| Category name                                  | `text-[12.5px]`                | `text-[9.5px]`                 |
| Label / recurring-badge gap                    | `gap-1.5`                      | `gap-1`                        |
| Label                                          | `text-[14.5px]`                | `text-[11px]`                  |
| Recurring badge icon                           | `size="15"`                    | `size="11"`                    |
| Description line                               | `text-[12.5px]`                | `text-[9.5px]`                 |
| Amount column                                  | `w-[120px]`, `text-[15px]`     | `w-[90px]`, `text-[11px]`      |
| Action column                                  | `w-16` (64px)                  | `w-12` (48px)                  |
| Delete button / locked badge                   | `size-7`, `rounded-lg`         | `size-[21px]`, `rounded-[7px]` |
| Trash / lock icon                              | `size="14"`                    | `size="11"`                    |

### Inline form — `entry-form/entry-form.html`

| What                        | Before                                                    | After                                                                              |
| --------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Reconcile checkbox          | `size-7`, `rounded-lg`                                    | `size-[21px]`, `rounded-[7px]`                                                     |
| Check icon                  | `size="14"`                                               | `size="11"`                                                                        |
| Date picker width           | `w-[132px]`                                               | `w-[99px]`                                                                         |
| Date input                  | `text-[12.5px]`, default height                           | `text-[9.5px]`, `h-auto py-0` + `[&_input]:h-auto [&_input]:py-0.5` + addon `py-0` |
| Category select             | `w-[170px]`, `gap-2`, `px-1.5 py-1`, `rounded-[7px]`      | `w-[128px]`, `gap-1.5`, `px-1 py-0.5`, `rounded-[5px]`                             |
| Select trigger text         | `text-[12px]`                                             | `text-[9px]`                                                                       |
| Select trigger swatch       | `size-6` (24px), `rounded-[7px]`                          | `size-[18px]`, `rounded-[5px]`                                                     |
| Select trigger swatch icon  | `size="13"`                                               | `size="10"`                                                                        |
| Label/description stack gap | `gap-1`                                                   | `gap-0.5`                                                                          |
| Label row gap               | `gap-2`                                                   | `gap-1.5`                                                                          |
| Label input                 | `px-2 py-1`, `text-[13.5px]`, `rounded-[7px]`             | `px-1.5 py-0.5`, `text-[10px]`, `rounded-[5px]`                                    |
| Label inline error          | `text-[11px]`                                             | `text-[8.5px]`                                                                     |
| Description input           | `px-2 py-0.5`, `text-[12px]`, `rounded-[7px]`             | `px-1.5 py-0`, `text-[9px]`, `rounded-[5px]`                                       |
| Amount stack gap            | `gap-1`                                                   | `gap-0.5`                                                                          |
| Amount row gap              | `gap-1`                                                   | `gap-0.5`                                                                          |
| Débit/Crédit pair gap       | `gap-[3px]`                                               | `gap-[2px]`                                                                        |
| Débit/Crédit buttons        | `px-1.5 py-1`, `text-[11px]`, `rounded-md`                | `px-1 py-0.5`, `text-[8.5px]`, `rounded-[4px]`                                     |
| Amount input                | `w-[90px]`, `px-2 py-1.5`, `text-[14px]`, `rounded-[7px]` | `w-[68px]`, `px-1.5 py-1`, `text-[10.5px]`, `rounded-[5px]`                        |
| Amount inline error         | `text-[11px]`                                             | `text-[8.5px]`                                                                     |
| Action column               | `w-16`, `gap-1`                                           | `w-12`, `gap-[3px]`                                                                |
| Save / cancel buttons       | `size-7`, `rounded-lg`                                    | `size-[21px]`, `rounded-[7px]`                                                     |
| Save / cancel icons         | `size="14"`                                               | `size="11"`                                                                        |

## Notes

- **The approved table's `checkbox size-[19px] -> size-[14px]` row doesn't match
  the code**: there is no `size-[19px]` anywhere in `src/`. The register's
  checkbox is `size-7` (28px), deliberately equal to the delete button's
  footprint (see the template comment in `entry-row.html`). Both scaled to
  `size-[21px]` — 0.75 × 28, the same ratio the table's 19→14 expresses —
  so the two stay equal and the 11px glyph still fits.
- **Nothing in the specs pins these values**, so `docs/spec/06-entries.md` needs
  no amendment for this change.
- **`docs/design/design.html` is readable** (escaped-JSON inline styles) and its
  register row is the pre-existing density — `gap:16px; padding:12px 20px`, a
  170px category column, a 24px swatch. This change is a deliberate departure
  from it, approved as the 0.75x target, so the prototype was used only to
  confirm the "before" column above.
- No `data-testid`, aria attribute or tooltip string changed.

`npm run lint` and `npm test` pass (42 files, 378 tests).
