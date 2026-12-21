// Shared helpers for the AUD-160 answer-key specs. They read and write the
// browser's cookies directly, so the specs see what the browser really holds.
// They also run before the app is started, when there is no $document service.
/* eslint-disable angular/document-service */

export const signInCookieNames = [
  'crsSignInState',
  'crsToken',
  'crsAuthProviderType',
  'intendedRoute',
  'regType',
];

// At least 32 characters, all from A-Z a-z 0-9 _ -
export const signInStatePattern = /^[A-Za-z0-9_-]{32,}$/;

export const readCookie = (name) => {
  const prefix = name + '=';
  const entry = document.cookie
    .split('; ')
    .find((part) => part.startsWith(prefix));
  return entry === undefined
    ? undefined
    : decodeURIComponent(entry.slice(prefix.length));
};

export const writeCookie = (name, value) => {
  document.cookie = name + '=' + encodeURIComponent(value) + '; path=/';
};

export const removeCookie = (name) => {
  const expired = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  document.cookie = expired;
  document.cookie = expired + '; path=/';
};

export const removeSignInCookies = () => {
  signInCookieNames.forEach(removeCookie);
};

// Reads one query parameter from an address that may be relative.
export const queryParam = (address, name) =>
  new URL(address, 'http://placeholder.invalid/').searchParams.get(name);

// Runs the digest and answers pending HTTP requests and timers until nothing
// is left, so a test sees the final state.
export const settle = ($rootScope, $httpBackend, $timeout) => {
  const nothingToDo =
    /No pending request to flush|No deferred tasks to be flushed/;
  const tryFlush = (flush) => {
    try {
      flush();
      return true;
    } catch (error) {
      if (nothingToDo.test(error.message)) {
        return false;
      }
      throw error;
    }
  };
  for (let round = 0; round < 10; round++) {
    $rootScope.$digest();
    const answered = tryFlush(() => $httpBackend.flush());
    const ticked = tryFlush(() => $timeout.flush());
    if (!answered && !ticked) {
      break;
    }
  }
  $rootScope.$digest();
};
