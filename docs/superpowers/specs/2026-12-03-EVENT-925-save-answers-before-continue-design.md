# EVENT-925: Save every answer before the registration page moves on

Ticket: [EVENT-925](https://flightdeck.cru.org/cru/browse/EVENT-925)
Size: small change (a bug fix in 3 or 4 files)

## Why

A registrant can type or pick an answer, click Continue right away, and lose
that answer. It is never sent to the API, so it is missing from their
registration with no warning.

Most question boxes wait a moment after the registrant stops typing before
they pass the value to the answer: 1 second for text areas, email and dates,
0.3 seconds for names, numbers, checkboxes and others (`ng-model-options`
`debounce` in the block templates). Radio and ethnicity questions wait with
their own timer (1 second and 0.3 seconds, in `blocks.js`).

When the registrant leaves the page, `saveAllAnswers()` in
`registration.controller.js` saves only the answers that changed. An answer
still inside its wait looks unchanged, so it is skipped. The page moves on and
the late value is never saved.

For Continue the cause is exact. The button is a `type="submit"` button inside
the page's `<form>`, but it runs `goToNext()` with `ng-click`. AngularJS runs
`ng-click` before the form's own submit step, and that submit step is what
hands over every waiting value (`FormController.$commitViewValue()`). The
AngularJS 1.8.3 docs for `form` warn about this: "Note that `ngClick` events
will occur before the model is updated. Use `ngSubmit` to have access to the
updated model."

The ticket suggested turning off Continue until the save finishes. The button
already does that (`ng-disabled="savingAnswers"`, and it shows "Saving..."),
so that idea would not fix the bug.

The ticket was filed by a developer who has left Cru, with no report of which
question or event. This spec treats every question type the same.

## Approaches

- **A. Hand over waiting answers before every save that leaves the page
  (picked).** Use AngularJS's own submit path for Continue, call the same
  built-in `$commitViewValue()` for the other ways off the page, and add a
  "finish now" step to the two custom timers. It fixes the cause, covers every
  question type, and typing feels the same. The only custom code is the timer
  step, and the form editor already uses that pattern (`flushPendingSave()` in
  `eventForm.controller.js`, from PR #1006).
- **B. Make each box hand over its value when the registrant clicks away from
  it** (`updateOn: 'default blur'` in every template). This is small, but it
  relies on the browser's blur event firing before the click, and every new
  question template has to remember the setting. Not picked.
- **C. Grey out Continue while any answer is still waiting.** This is the
  ticket's idea taken further. A fast typist gets a button that does nothing
  for up to a second, and it needs more tracking code than A. Not picked.

## In scope

Every way a registrant leaves a registration page must hand over waiting
answers before `saveAllAnswers()` decides what to save:

1. **Continue / Next Page** (`pageRegistration.html`): run `goToNext()` from
   `ng-submit` on the form instead of `ng-click` on the button, so AngularJS
   commits waiting values first. Use one or the other, never both, so a click
   or Enter runs `goToNext()` once.
2. **Go Back** (`pageRegistration.html`, `previousPage()`): commit the page
   form's waiting values before saving.
3. **Review Registration** (the link button in `registration.html`,
   `reviewRegistration()`): commit waiting values before saving.
4. **Registrant links in the sidebar and any other route change**: the
   `$routeChangeStart` save in `registration.controller.js` commits waiting
   values before saving.
5. **Radio question and ethnicity question custom timers** (`blocks.js`): each
   gets a way to apply its waiting value at once and cancel its timer. Steps 1
   to 4 trigger it before they save.
6. **Admin Edit Registrant popup** (`editRegistrationModal.controller.js`,
   opened from the event's registrations list): Save and "Save & Set as
   Completed" run from a click, so they hand over waiting values (form fields
   and the radio and ethnicity timers) before deciding what changed. Added
   during the build after the developer asked for it in this PR.

How the controller reaches the page form and the custom timers (a form name, a
scope event, a shared helper) is the builder's call. It must work for nested
forms like the address question's `ng-form`.

## Out of scope

- Changing or removing the wait times. Typing should feel the same.
- Continue looking greyed out for up to a second while the last required field
  is still in its wait. That is a small annoyance, not lost data.
- The 15-second auto-save and saving when the browser tab is closed or
  refreshed.
- `app/features/reviewRegistration/reviewRegistration.controller.js`. It is a
  one-way-door file (checkout). Do not change it.

## Acceptance criteria

Each one is about a registrant on a registration page in register mode, unless
it says preview.

1. Typing a new value into a question that waits (for example a text area with
   a 1 second wait) and clicking Continue before the wait ends sends
   `PUT answers/<id>` with the new value before the page changes.
2. The same as 1, but pressing Enter in a single-line text question instead of
   clicking Continue, on a page whose required fields are filled.
3. The same as 1, but clicking Go Back.
4. The same as 1, but clicking Review Registration.
5. The same as 1, but clicking another registrant's link in the sidebar (a
   route change).
6. Picking a radio choice and clicking Continue within 1 second sends the new
   value. The same is true for typing an "Other" answer on a radio question.
7. Picking an ethnicity choice and clicking Continue within 0.3 seconds sends
   the new value.
8. A value typed into the address question (a nested form) and not yet passed
   along is sent when Continue is clicked.
9. One click on Continue, or one Enter, runs the save and the page change
   once. No answer is sent twice for the same change, and a timer that was
   waiting does not send it again later.
10. When Continue is disabled (a required field is empty or a field is
    invalid), clicking it or pressing Enter does not save or change the page,
    the same as today.
11. In preview mode, Continue, Go Back and Review Registration still send no
    `PUT answers` requests.
12. While a registrant is still typing, values still wait before they are
    passed along, the same as today.
13. In the admin Edit Registrant popup, typing a new value (or picking a radio
    or ethnicity choice) and clicking Save before the wait ends sends the new
    value. The same is true for "Save & Set as Completed".

## Risky

No. The change touches `app/scripts/directives/page/pageRegistration.html`,
`app/features/registration/registration.controller.js`,
`app/features/registration/registration.html`,
`app/scripts/directives/blocks/blocks.js` and
`app/features/editRegistrationModal/editRegistrationModal.controller.js`. None of them is in
`.github/CODEOWNERS`, so this is a two-way door. It must not touch
`reviewRegistration.controller.js` or any other path that CODEOWNERS gives an
owner. If the build needs one of those, stop and ask.

## Feature flag

None. ERT is on Pipeline v2, but this is a bug fix with no new behavior to
turn on, and the repo has no feature flag system. If it breaks, roll back with
a revert PR (see `docs/safety-nets.md`).

## Questions for the BA

None.
