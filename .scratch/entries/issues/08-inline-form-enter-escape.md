# 08 — Validate the inline entry form with Enter, cancel with Escape

**What to build:** Pressing Enter in the inline row's label, description or
amount field saves the entry, through the same validation path the save button
uses — inline errors and the amount toast included. Escape abandons the edit,
exactly as the cancel button does. Today Enter in those fields does nothing.

**Blocked by:** None — can start immediately

**Status:** done

- [x] Enter in `entry-form-label`, `entry-form-description` and
      `entry-form-amount` calls `attemptSave()`, so the draft goes through
      `submit(this.fields, …)` rather than a second validation path
- [x] An invalid draft saved by Enter still shows the inline label error, the
      inline amount error and emits `amountRejected` for the container's toast
- [x] Escape in those three fields emits `cancelled`, same as `entry-cancel`
- [x] Neither key bubbles to the row's `(keydown.enter)="startEdit(entry)"` in
      `account.html` — the row must not reopen behind the save
- [x] Enter inside the date picker (committing a typed date, the calendar
      popover) and inside the category select (choosing an option) is left to
      those components: the handlers are bound on the three `<input>`s, not on
      the form's host
- [x] Enter saves the creation row (`entry-new-row`) as well as an edited row
- [x] Component specs cover: Enter saving from each of the three fields, Enter
      running the same validation as the button, Escape cancelling from each
      field, neither event bubbling, and the picker/select Enter staying theirs
- [x] `docs/spec/06-entries.md` records the new user-facing behaviour
- [x] `npm run lint` and `npm test` pass
