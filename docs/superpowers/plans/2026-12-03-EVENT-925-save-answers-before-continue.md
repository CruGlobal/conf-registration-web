# EVENT-925 Save Answers Before Leaving the Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every way off a registration page hands over answers that are still in their typing wait before `saveAllAnswers()` decides what to save.

**Architecture:** The registration controller broadcasts one event down its scope before each save that leaves the page. The `page` directive answers it by calling the page form's built-in `$commitViewValue()`. The radio and ethnicity questions answer it by applying their waiting value right away. Continue moves from `ng-click` to `ng-submit`, so AngularJS's own form submit commits waiting values first.

**Tech Stack:** AngularJS 1.8.3, Karma + Jasmine, ES modules through webpack.

**Spec:** `docs/superpowers/specs/2026-12-03-EVENT-925-save-answers-before-continue-design.md`

## Global Constraints

- Do not edit anything in `app/scripts/answer-key/EVENT-925/`. Do not special-case inputs to make tests pass.
- Do not change or remove any `ng-model-options` debounce or either custom timer's wait (1000 ms radio, 300 ms ethnicity). Typing must feel the same.
- Do not touch `app/features/reviewRegistration/reviewRegistration.controller.js` or any other path that `.github/CODEOWNERS` gives an owner. If the build needs one, stop and ask.
- No feature flag.
- Use Yarn, never npm. Do not commit with `--no-verify`.

## Review Focus

1. A radio or ethnicity question with no waiting change: the "apply now" step must not overwrite `answer.value` (rules can set it, for example `clearAnswerIfOptionHidden`). Test: broadcast the event with no pending change after a rule set `answer.value = null`; the value stays `null`.
2. A second Continue while a save is in flight (double click, Enter twice): `goToNext()` runs once. Test: submit the form twice while `savingAnswers` is true; one `PUT` per changed answer.
3. Review Registration when there is no current registrant (welcome page): it still goes to review and does not throw. Test: `reviewRegistration()` with `currentRegistrant` undefined calls no `PUT` and goes to `/reviewRegistration/<id>`.
4. Enter inside a text area adds a new line and does not submit the page. Test: the textarea keeps the default behaviour (no `ng-keypress` submit is added); check the form has no handler that submits on Enter from a textarea.
5. A waiting value that is invalid (for example a bad email, which uses `allowInvalid`) is committed and then skipped by `saveAllAnswers()` exactly as today. Test: type `not-an-email` in an email question and click Continue; no `PUT` for that answer, same as when the wait has ended.

The checker writes these tests in its unit-test job (`/implement` step 7a). Builders do not write tests.

---

### Task 1: Commit waiting answers on every way off the page

**Files:**

- Create: `app/scripts/constants/registrationEvents.js`
- Modify: `app/scripts/directives/page/pageRegistration.html` (the `<form>` and the two buttons)
- Modify: `app/scripts/directives/page/page.js`
- Modify: `app/features/registration/registration.controller.js` (`goToNext`, `previousPage`, `reviewRegistration`, the `$routeChangeStart` handler)

**Interfaces:**

- Produces: `export const commitPendingAnswersEvent = 'registration:commitPendingAnswers';` in `app/scripts/constants/registrationEvents.js`. Task 2 listens for it.
- Produces: in `RegistrationCtrl`, a private `function commitPendingAnswers()` that does `$scope.$broadcast(commitPendingAnswersEvent)`. It must run inside a digest (all four callers already are).

- [ ] **Step 1: Run the answer keys to see the starting point**

Run: `yarn karma start --single-run 2>&1 | grep -E "✖|tests completed|tests failed"`
Expected: the 13 EVENT-925 answer-key failures named in the spec's criteria 1 to 9, all "Expected 0 to be greater than 0" or "Expected 0 to be 1".

- [ ] **Step 2: Create `app/scripts/constants/registrationEvents.js`** with the one export above.

- [ ] **Step 3: Page form uses submit for Continue**

In `pageRegistration.html`: add `ng-submit="!savingAnswers && pageIsValid(page.id) && goToNext()"` to the `<form>`. Remove `ng-click="goToNext()"` from the Continue button and keep `type="submit"` and its `ng-disabled`. Go Back keeps `type="button"` and `ng-click="previousPage()"`.

- [ ] **Step 4: `page` directive commits its form on the event**

In `page.js`, add a `link(scope, element)` that listens with `scope.$on(commitPendingAnswersEvent, ...)` and calls `$commitViewValue()` on the `FormController` of the `<form>` inside the element (`element.find('form').controller('form')`), skipping when there is none (the editor template has no form). Nested `ng-form`s, like the address question's, are controls of the page form, so one call covers them.

- [ ] **Step 5: Controller calls `commitPendingAnswers()` first**

At the top of `goToNext`, `previousPage`, `reviewRegistration` and the `$routeChangeStart` handler (before its `isUndefined` check and before `saveAllAnswers()`). Do not call it from the 15 second `$interval` save.

- [ ] **Step 6: Run the answer keys**

Run: `yarn karma start --single-run 2>&1 | grep -E "✖|tests completed|tests failed"`
Expected: every EVENT-925 test passes except the radio and ethnicity ones (criteria 3, 5, 6, 7 radio tests and criterion 9), which wait on Task 2. No other spec in the suite newly fails.

- [ ] **Step 7: Lint and commit**

```bash
yarn eslint app/scripts/constants/registrationEvents.js app/scripts/directives/page/page.js app/features/registration/registration.controller.js && yarn lint:ts
git add app/scripts/constants/registrationEvents.js app/scripts/directives/page/ app/features/registration/registration.controller.js
git commit -m "EVENT-925 Commit waiting answers before leaving a registration page"
```

### Task 2: Radio and ethnicity questions apply a waiting choice on request

**Files:**

- Modify: `app/scripts/directives/blocks/blocks.js` (the `radioQuestion` controller around line 155 and the `ethnicityQuestion` controller around line 417)

**Interfaces:**

- Consumes: `commitPendingAnswersEvent` from `app/scripts/constants/registrationEvents.js` (Task 1).

- [ ] **Step 1: Add "apply now" to each custom timer**

In each controller, keep `updateAnswerValueDebounced` and its wait as they are. Track whether a timer is waiting (set `currentTimeout = null` when it fires). Add `$scope.$on(commitPendingAnswersEvent, ...)` that, only when a timer is waiting, cancels it and sets `$scope.answer.value` the same way the timer would (the `otherSentinel` check included). With no waiting timer it does nothing (Review Focus 1). Share one small helper between the two controllers if it stays readable; otherwise keep the two copies side by side.

- [ ] **Step 2: Run the answer keys**

Run: `yarn karma start --single-run 2>&1 | grep -E "✖|tests completed|tests failed"`
Expected: all 23 EVENT-925 tests pass, and the rest of the suite passes as before.

- [ ] **Step 3: Lint and commit**

```bash
yarn eslint app/scripts/directives/blocks/blocks.js
git add app/scripts/directives/blocks/blocks.js
git commit -m "EVENT-925 Apply a waiting radio or ethnicity choice before the page saves"
```
