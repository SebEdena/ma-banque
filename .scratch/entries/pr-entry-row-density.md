# feat(entries): scale the register row to 0.9x

The account register's row drops from 66px to 54px. Height alone would have
squashed it, so the row's typography, control sizes, column widths, gap and
padding all scale by the same 0.9 factor — and so does the inline edit form,
which has to keep fitting inside the shorter row.

An earlier pass of this change used 0.75x (a 50px row). The line height was
right, but the contents were too small to read comfortably, so the scale was
raised to 0.9x, the row to 54px, and the horizontal padding trimmed from `px-4`
to `px-3.5` to keep the width the larger type costs.

## How to see it

```sh
git switch main                   && npm run start:mock   # before
git switch feat/entry-row-density && npm run start:mock   # after
```

Open any account; the register is the list under the filter bar. Click a row to
check the inline form, and "Nouvelle écriture" to check the creation row.

## Before / after

### Row shell — `account.ts`, `account.html`

| What                                    | Before      | After           |
| --------------------------------------- | ----------- | --------------- |
| `ROW_HEIGHT` (virtual-scroll item size) | `66`        | `54`            |
| Row horizontal padding                  | `px-5`      | `px-3.5`        |
| Row column gap                          | `gap-4`     | `gap-3`         |
| Creation row padding                    | `px-5 py-3` | `px-3.5 py-1.5` |
| Creation row gap                        | `gap-4`     | `gap-3`         |

### Read-only row — `entry-row/entry-row.html`

| What                                           | Before                         | After                           |
| ---------------------------------------------- | ------------------------------ | ------------------------------- |
| Reconcile box / system lock box                | `size-7` (28px), `rounded-lg`  | `size-[25px]`, `rounded-[8px]`  |
| Check / lock icon in that box                  | `size="14"`                    | `size="13"`                     |
| Reconcile hit area (negative margin + padding) | `-ml-5 -mr-2 pl-5 pr-2`        | `-ml-3.5 -mr-1.5 pl-3.5 pr-1.5` |
| Date column                                    | `w-[116px]`, `text-[13px]`     | `w-[104px]`, `text-[12px]`      |
| Category column                                | `w-[170px]`, `gap-2.5`         | `w-[153px]`, `gap-2`            |
| Category swatch                                | `size-[30px]`, `rounded-[9px]` | `size-[27px]`, `rounded-[8px]`  |
| Category icon                                  | `size="15"`                    | `size="13"`                     |
| Category name                                  | `text-[12.5px]`                | `text-[11px]`                   |
| Label / recurring-badge gap                    | `gap-1.5`                      | `gap-1`                         |
| Label                                          | `text-[14.5px]`                | `text-[13px]`                   |
| Recurring badge icon                           | `size="15"`                    | `size="13"`                     |
| Description line                               | `text-[12.5px]`                | `text-[11px]`                   |
| Amount column                                  | `w-[120px]`, `text-[15px]`     | `w-[108px]`, `text-[13.5px]`    |
| Action column                                  | `w-16` (64px)                  | `w-14` (56px)                   |
| Delete button / locked badge                   | `size-7`, `rounded-lg`         | `size-[25px]`, `rounded-[8px]`  |
| Trash / lock icon                              | `size="14"`                    | `size="13"`                     |

### Inline form — `entry-form/entry-form.html`

| What                        | Before                                                    | After                                                                               |
| --------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Reconcile checkbox          | `size-7`, `rounded-lg`                                    | `size-[25px]`, `rounded-[8px]`                                                      |
| Check icon                  | `size="14"`                                               | `size="13"`                                                                         |
| Date picker width           | `w-[132px]`                                               | `w-[119px]`                                                                         |
| Date input                  | `text-[12.5px]`, default height                           | `text-[11.5px]`, `h-auto py-0` + `[&_input]:h-auto [&_input]:py-0.5` + addon `py-0` |
| Category select             | `w-[170px]`, `gap-2`, `px-1.5 py-1`, `rounded-[7px]`      | `w-[153px]`, `gap-1.5`, `px-1 py-0.5`, `rounded-[6px]`                              |
| Select trigger text         | `text-[12px]`                                             | `text-[11px]`                                                                       |
| Select trigger swatch       | `size-6` (24px), `rounded-[7px]`                          | `size-[22px]`, `rounded-[6px]`                                                      |
| Select trigger swatch icon  | `size="13"`                                               | `size="12"`                                                                         |
| Label/description stack gap | `gap-1`                                                   | `gap-0.5`                                                                           |
| Label row gap               | `gap-2`                                                   | `gap-1.5`                                                                           |
| Label input                 | `px-2 py-1`, `text-[13.5px]`, `rounded-[7px]`             | `px-1.5 py-0.5`, `text-[12px]`, `rounded-[6px]`                                     |
| Label inline error          | `text-[11px]`                                             | `text-[10px]`                                                                       |
| Description input           | `px-2 py-0.5`, `text-[12px]`, `rounded-[7px]`             | `px-1.5 py-0`, `text-[11px]`, `rounded-[6px]`                                       |
| Amount stack gap            | `gap-1`                                                   | `gap-0.5`                                                                           |
| Amount row gap              | `gap-1`                                                   | `gap-0.5`                                                                           |
| Débit/Crédit pair gap       | `gap-[3px]`                                               | `gap-[2px]`                                                                         |
| Débit/Crédit buttons        | `px-1.5 py-1`, `text-[11px]`, `rounded-md`                | `px-1 py-0.5`, `text-[10px]`, `rounded-[5px]`                                       |
| Amount input                | `w-[90px]`, `px-2 py-1.5`, `text-[14px]`, `rounded-[7px]` | `w-[82px]`, `px-1.5 py-0.5`, `text-[12.5px]`, `rounded-[6px]`                       |
| Amount inline error         | `text-[11px]`                                             | `text-[10px]`                                                                       |
| Action column               | `w-16`, `gap-1`                                           | `w-14`, `gap-[3px]`                                                                 |
| Save / cancel buttons       | `size-7`, `rounded-lg`                                    | `size-[25px]`, `rounded-[8px]`                                                      |
| Save / cancel icons         | `size="14"`                                               | `size="13"`                                                                         |

## Notes

- **First built at 0.75x and revised.** The 50px row's line height read well,
  but every label, amount and column header was too small. 0.9x keeps most of
  the density gain at legible type: in a 1440×900 window the register viewport
  is 705px, so fully visible rows go from 10 (at 66px) to 13 (at 54px).
- **The approved table's `checkbox size-[19px] -> size-[14px]` row doesn't match
  the code**: there is no `size-[19px]` anywhere in `src/`. The register's
  checkbox is `size-7` (28px), deliberately equal to the delete button's
  footprint (see the template comment in `entry-row.html`). Both scaled to
  `size-[25px]` (0.9 × 28), so the two stay equal and the 13px glyph fits.
- **Nothing in the specs pins these values**, so `docs/spec/06-entries.md` needs
  no amendment for this change.
- **`docs/design/design.html` is readable** (escaped-JSON inline styles) and its
  register row is the pre-existing density — `gap:16px; padding:12px 20px`, a
  170px category column, a 24px swatch. This change is a deliberate departure
  from it, so the prototype was used only to confirm the "before" column above.
- No `data-testid`, aria attribute or tooltip string changed.

`npm run lint` and `npm test` pass (42 files, 407 tests).
