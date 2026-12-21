// A one-time value this browser makes before it starts a sign in. It goes to the API with the
// first request of the sign in, and the API hands it back on the /auth/:token redirect. The
// /auth/:token route only accepts a sign in whose value matches the one kept here, so the sign in
// that finishes in this browser is always one this browser started.
angular
  .module('confRegistrationWebApp')
  .factory('signInState', function ($cookies, $window) {
    const cookieName = 'crsSignInState';
    // Long enough to finish signing in with a provider, short enough that the value does not linger.
    const lifetimeMs = 30 * 60 * 1000;

    const generate = () => {
      const bytes = new $window.Uint8Array(24);
      $window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
    };

    return {
      // The value for a sign in that is starting. All tabs share one value, so a sign in started in
      // one tab can finish in another.
      current() {
        let value = $cookies.get(cookieName);
        if (!value) {
          value = generate();
          $cookies.put(cookieName, value, {
            path: '/',
            expires: new Date(Date.now() + lifetimeMs),
            secure: $window.location.protocol === 'https:',
            samesite: 'lax',
          });
        }
        return value;
      },

      // Whether the value that came back with a sign in is the one this browser made.
      matches(value) {
        const expected = $cookies.get(cookieName);
        return Boolean(value) && Boolean(expected) && value === expected;
      },

      clear() {
        $cookies.remove(cookieName, { path: '/' });
      },
    };
  });
