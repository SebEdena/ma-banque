# 09 — Fix the register rows' screen-reader semantics

**What to build:** A screen reader moving through the register says which entry
it is on. Today a row is a bare focusable `div` with no accessible name, the
virtual-scroll list has no list semantics, and the icon-only lock and recurring
badges carry a tooltip but no text alternative — so they announce as nothing.

Scope is the defects, not a restructuring: the row deliberately stays
focusable-but-not-`role="button"` (it hosts its own buttons, which a button role
would nest inside another), and that decision is not revisited here.

**Blocked by:** None — can start immediately

**Status:** done

- [x] The row carries an `aria-label` composing its date, category, label and
      amount into one phrase, so focus announces the entry instead of loose
      text; the label is dropped while the inline form has replaced the row,
      where it would only talk across the fields
- [x] The viewport is `role="list"` with an `aria-label`, and each row is
      `role="listitem"`
- [x] Each row states its own position (`aria-posinset`) and the list's size
      (`aria-setsize`), which virtual scrolling otherwise destroys —
      `aria-setsize="-1"` while further pages are still outstanding, since the
      backend returns `has_more` rather than a total
- [x] The lock badges (`entry-system-checkbox`, `entry-locked`) and the
      recurring badge (`entry-recurring`) carry `aria-label`s; the tooltip
      directive wires up no `aria-describedby`, so the tooltip alone left them
      unannounced. Tooltip copy is unchanged
- [x] `role="checkbox"` on the reconcile `<button>` verified sound and left as
      is: the role is permitted on a button, `aria-checked` and an `aria-label`
      are both present, and the native button keeps Space/Enter activation
- [x] System rows staying out of the tab order verified as intended — there is
      nothing on them to activate — with the lock state announced by the badges
      above rather than by a focus stop
- [x] `role="button"` was not added
- [x] Component specs cover the list/listitem roles, the composed row label,
      its absence while editing, the unknown `aria-setsize`, the system row's
      name and non-focusability, and the badges' text alternatives
- [x] `docs/spec/06-entries.md` records the semantics
- [x] `npm run lint` and `npm test` pass

## Comments

- Known limitation, deliberately not worked around: CDK's
  `.cdk-virtual-scroll-content-wrapper` sits between the `role="list"` viewport
  and its `role="listitem"` rows. It stays a plain `div` because CDK positions
  it with a transform, so flattening it out of the accessibility tree
  (`display: contents`) would break the scrolling itself. `aria-posinset` /
  `aria-setsize` on each row is what carries the position information
  regardless.
