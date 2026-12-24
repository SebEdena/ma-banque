# 07 — Scale the register row to 0.9x

**What to build:** The account register reads as a denser list — the row drops
from 66px to 54px and everything inside it scales by the same 0.9 factor, so
the result is a genuinely smaller row rather than a squashed one. The inline
edit form rescales with it and still fits inside the shorter row.

**Blocked by:** None — can start immediately

**Status:** done

- [x] `ROW_HEIGHT` is 54 and CDK Virtual Scroll sizes its scrollbar off it
- [x] Row padding, column gap, date/category/amount/action column widths, type
      sizes, swatch and control sizes all scale by 0.9 (rounded to sensible
      values) in `account.html` and `entry-row/entry-row.html`
- [x] The creation row (`entry-new-row`) matches the new padding and gap
- [x] `entry-form/entry-form.html` rescales to the same factor — the date
      picker, category select, label/description inputs, débit/crédit toggle,
      amount field and save/cancel buttons all shrink so the two-line form fits
      the 54px row
- [x] Every `data-testid`, aria attribute and tooltip string is unchanged, so
      the e2e and unit selectors keep resolving
- [x] `entry-row.spec.ts`'s hit-area assertion tracks the new negative margins
      (`-ml-3.5`/`-mr-1.5`, matching `px-3.5`/`gap-3`)
- [x] `npm run lint` and `npm test` pass

## Comments

- First built at 0.75x (50px row). Reviewed in a headless capture and rejected:
  the line height read well but the contents were too small. Rescaled to 0.9x,
  the row raised to 54px and the horizontal padding trimmed to `px-3.5`, which
  keeps the density gain while leaving the type legible.
- The approved target table listed the checkbox as `size-[19px] -> size-[14px]`,
  but no `size-[19px]` exists in `src/`: the register checkbox is `size-7`
  (28px), deliberately equal to the delete button's footprint. Both scaled to
  `size-[25px]` (0.9 × 28) so the pair stays equal and the 13px glyph fits.
- `docs/design/design.html` describes the pre-scale density, so it was used to
  confirm the "before" values only — this change knowingly departs from it.
- Before/after table and reproduction steps: `.scratch/entries/pr-entry-row-density.md`.
