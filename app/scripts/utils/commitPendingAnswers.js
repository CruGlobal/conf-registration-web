import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';

// Question boxes wait a moment before they pass a typed value to the answer.
// This asks every question under `scope` to pass it now, so a save sees the
// change. A page directive commits its own form when it hears the event; a
// screen with no page directive (like the admin edit popup) passes its form.
// Must run inside a digest.
export function commitPendingAnswers(scope, form) {
  scope.$broadcast(commitPendingAnswersEvent);
  if (form) {
    form.$commitViewValue();
  }
}
