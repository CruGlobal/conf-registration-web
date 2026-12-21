import 'angular-mocks';

describe('Service: signInState', () => {
  const cookieName = 'crsSignInState';
  const existingValue = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4';

  describe('in the browser', () => {
    beforeEach(angular.mock.module('confRegistrationWebApp'));

    let signInState, $cookies, $window;

    const removeCookie = () => {
      $cookies.remove(cookieName, { path: '/' });
    };

    beforeEach(inject((_signInState_, _$cookies_, _$window_) => {
      signInState = _signInState_;
      $cookies = _$cookies_;
      $window = _$window_;
      removeCookie();
    }));

    afterEach(() => {
      jasmine.clock().uninstall();
      removeCookie();
    });

    describe('current()', () => {
      it('makes a value of 48 hex characters from 24 random bytes', () => {
        spyOn($window.crypto, 'getRandomValues').and.callThrough();

        const value = signInState.current();

        expect(value).toMatch(/^[0-9a-f]{48}$/);
        expect($window.crypto.getRandomValues).toHaveBeenCalledTimes(1);
        const bytes = $window.crypto.getRandomValues.calls.argsFor(0)[0];

        expect(bytes).toEqual(jasmine.any($window.Uint8Array));
        expect(bytes.length).toBe(24);
      });

      it('pads each byte to two characters', () => {
        spyOn($window.crypto, 'getRandomValues').and.callFake((bytes) => {
          bytes.fill(0);
          bytes[23] = 255;
          return bytes;
        });

        expect(signInState.current()).toBe('0'.repeat(46) + 'ff');
      });

      it('keeps the value in the crsSignInState cookie', () => {
        expect($cookies.get(cookieName)).toBeUndefined();

        const value = signInState.current();

        expect($cookies.get(cookieName)).toBe(value);
      });

      it('gives the same value until it is cleared', () => {
        const value = signInState.current();

        expect(signInState.current()).toBe(value);
        expect(signInState.current()).toBe(value);
      });

      it('makes a different value for each new sign in', () => {
        const values = _.times(5, () => {
          removeCookie();
          return signInState.current();
        });

        expect(_.uniq(values).length).toBe(5);
      });

      it('stores the cookie for the whole site, for 30 minutes, lax, and not secure on http', () => {
        jasmine.clock().install();
        jasmine.clock().mockDate(new Date('2026-01-01T12:00:00Z'));
        spyOn($cookies, 'put').and.callThrough();

        const value = signInState.current();

        // Karma serves the tests over http.
        expect($window.location.protocol).toBe('http:');
        expect($cookies.put).toHaveBeenCalledOnceWith(cookieName, value, {
          path: '/',
          expires: new Date('2026-01-01T12:30:00Z'),
          secure: false,
          samesite: 'lax',
        });
      });

      it('reuses a cookie that already exists and does not write it again', () => {
        $cookies.put(cookieName, existingValue, { path: '/' });
        spyOn($cookies, 'put').and.callThrough();
        spyOn($window.crypto, 'getRandomValues').and.callThrough();

        expect(signInState.current()).toBe(existingValue);
        expect($cookies.put).not.toHaveBeenCalled();
        expect($window.crypto.getRandomValues).not.toHaveBeenCalled();
        expect($cookies.get(cookieName)).toBe(existingValue);
      });
    });

    describe('matches()', () => {
      it('is true for the value this browser holds', () => {
        const value = signInState.current();

        expect(signInState.matches(value)).toBe(true);
      });

      it('is true for a cookie set by another tab', () => {
        $cookies.put(cookieName, existingValue, { path: '/' });

        expect(signInState.matches(existingValue)).toBe(true);
      });

      it('is false for any other value', () => {
        const value = signInState.current();

        expect(signInState.matches(existingValue)).toBe(false);
        expect(signInState.matches(value.slice(0, -1))).toBe(false);
        expect(signInState.matches(value + '0')).toBe(false);
        expect(signInState.matches(value.toUpperCase() + 'x')).toBe(false);
        expect(signInState.matches([value])).toBe(false);
        expect(signInState.matches([value, value])).toBe(false);
        expect(signInState.matches(true)).toBe(false);
      });

      it('is false for a missing or empty value', () => {
        signInState.current();

        expect(signInState.matches(undefined)).toBe(false);
        expect(signInState.matches(null)).toBe(false);
        expect(signInState.matches('')).toBe(false);
        expect(signInState.matches()).toBe(false);
      });

      it('is false when this browser holds no value', () => {
        expect(signInState.matches(existingValue)).toBe(false);
        expect(signInState.matches(undefined)).toBe(false);
        expect(signInState.matches('')).toBe(false);
        expect(signInState.matches('undefined')).toBe(false);
      });

      it('does not make a value', () => {
        signInState.matches(existingValue);

        expect($cookies.get(cookieName)).toBeUndefined();
      });

      it('does not use up the value', () => {
        const value = signInState.current();
        signInState.matches(existingValue);
        signInState.matches(value);

        expect($cookies.get(cookieName)).toBe(value);
      });
    });

    describe('clear()', () => {
      it('removes the cookie', () => {
        signInState.current();
        signInState.clear();

        expect($cookies.get(cookieName)).toBeUndefined();
      });

      it('makes the old value stop matching', () => {
        const value = signInState.current();
        signInState.clear();

        expect(signInState.matches(value)).toBe(false);
      });

      it('makes the next sign in get a new value', () => {
        const value = signInState.current();
        signInState.clear();
        const next = signInState.current();

        expect(next).toMatch(/^[0-9a-f]{48}$/);
        expect(next).not.toBe(value);
      });

      it('does nothing when there is no cookie', () => {
        expect(() => signInState.clear()).not.toThrow();
        expect($cookies.get(cookieName)).toBeUndefined();
      });
    });
  });

  describe('on an https page', () => {
    let $cookies;

    beforeEach(
      angular.mock.module('confRegistrationWebApp', ($provide) => {
        $cookies = {
          get: jasmine.createSpy('get'),
          put: jasmine.createSpy('put'),
          remove: jasmine.createSpy('remove'),
        };
        $provide.value('$cookies', $cookies);
        $provide.value('$window', {
          location: { protocol: 'https:' },
          Uint8Array: window.Uint8Array,
          crypto: window.crypto,
        });
      }),
    );

    it('marks the cookie secure', inject((signInState) => {
      const value = signInState.current();

      expect($cookies.put).toHaveBeenCalledWith(
        'crsSignInState',
        value,
        jasmine.objectContaining({
          path: '/',
          secure: true,
          samesite: 'lax',
        }),
      );
    }));

    it('clears the cookie on the path it was stored on', inject((
      signInState,
    ) => {
      signInState.clear();

      expect($cookies.remove).toHaveBeenCalledWith('crsSignInState', {
        path: '/',
      });
    }));
  });
});
