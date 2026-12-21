import 'angular-mocks';
import {
  readCookie,
  removeSignInCookies,
  settle,
  writeCookie,
} from './helpers';

// AUD-160 criteria 6 and 7: the sign in that comes back must be the one this
// browser started. The page address carries clientState, and it has to equal
// the crsSignInState cookie.

const startedValue = 'started_0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const otherValue = 'another_0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const urlToken = 'token-from-address';
const couldNotComplete =
  'Your sign in could not be completed. Please try again.';

describe('AUD-160 landing on /auth/:token', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let $rootScope, $location, $httpBackend, $timeout;
  let loginDialog, staffLoginWarning;
  let profileRequestTokens;

  beforeEach(() => {
    removeSignInCookies();
  });

  afterEach(() => {
    removeSignInCookies();
  });

  beforeEach(inject((
    _$rootScope_,
    _$location_,
    _$httpBackend_,
    _$timeout_,
    _loginDialog_,
    _staffLoginWarning_,
    $q,
    MinistriesCache,
    analytics,
  ) => {
    $rootScope = _$rootScope_;
    $location = _$location_;
    $httpBackend = _$httpBackend_;
    $timeout = _$timeout_;
    loginDialog = _loginDialog_;
    staffLoginWarning = _staffLoginWarning_;

    spyOn(loginDialog, 'show');
    spyOn(staffLoginWarning, 'show');
    spyOn(analytics, 'firePageViewEvent');

    // MinistryAdminsCache reloads when the session changes
    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);

    // Keep the session token each profile request was made with.
    profileRequestTokens = [];
    $httpBackend.whenGET('profile').respond((method, url, data, headers) => {
      profileRequestTokens.push(headers.Authorization);
      return [200, { authProviderType: 'GOOGLE', firstName: 'Test' }];
    });

    // Let the page the app starts on finish loading.
    settle($rootScope, $httpBackend, $timeout);
  }));

  const land = (query) => {
    $location.url('/auth/' + urlToken + (query ? '?' + query : ''));
    settle($rootScope, $httpBackend, $timeout);
  };

  describe('criterion 6: clientState equals the crsSignInState cookie', () => {
    beforeEach(() => {
      writeCookie('crsSignInState', startedValue);
    });

    it('starts the session with the token from the address', () => {
      land('clientState=' + startedValue);

      expect(readCookie('crsToken')).toBe(urlToken);
    });

    it('loads the profile with the new session and stores its provider type', () => {
      land('clientState=' + startedValue);

      expect(profileRequestTokens).toEqual([urlToken]);
      expect(readCookie('crsAuthProviderType')).toBe('GOOGLE');
    });

    it('goes on to the welcome page when no page was intended', () => {
      land('clientState=' + startedValue);

      expect($location.path()).toBe('/');
      expect($location.search().auth_error).toBeUndefined();
      expect(loginDialog.show).not.toHaveBeenCalled();
    });

    it('goes on to the intended page', () => {
      writeCookie('intendedRoute', '/help');
      land('clientState=' + startedValue);

      expect($location.path()).toBe('/help');
      expect($location.search().auth_error).toBeUndefined();
    });

    it('still shows the staff warning when staffLoginWarning=true', () => {
      land('clientState=' + startedValue + '&staffLoginWarning=true');

      expect(staffLoginWarning.show).toHaveBeenCalledWith('GOOGLE');
      expect($location.search().staffLoginWarning).toBeUndefined();
      expect(readCookie('crsToken')).toBe(urlToken);
    });

    it('does not show the staff warning without staffLoginWarning=true', () => {
      land('clientState=' + startedValue);

      expect(staffLoginWarning.show).not.toHaveBeenCalled();
    });

    it('replaces an older session with the new one', () => {
      writeCookie('crsToken', 'older-session');
      writeCookie('crsAuthProviderType', 'FACEBOOK');
      land('clientState=' + startedValue);

      expect(readCookie('crsToken')).toBe(urlToken);
      expect(readCookie('crsAuthProviderType')).toBe('GOOGLE');
    });

    it('removes the crsSignInState cookie', () => {
      land('clientState=' + startedValue);

      expect(readCookie('crsToken')).toBe(urlToken);
      expect(readCookie('crsSignInState')).toBeUndefined();
    });

    it('takes clientState out of the address', () => {
      land('clientState=' + startedValue);

      expect($location.path()).toBe('/');
      expect($location.search().clientState).toBeUndefined();
      expect($location.url()).not.toContain('clientState');
    });

    it('takes clientState out of the address when going on to the intended page', () => {
      writeCookie('intendedRoute', '/help');
      land('staffLoginWarning=true&clientState=' + startedValue);

      expect($location.path()).toBe('/help');
      expect($location.url()).not.toContain('clientState');
      expect($location.url()).not.toContain(startedValue);
    });
  });

  describe('criterion 7: clientState does not equal the crsSignInState cookie', () => {
    // cookie: undefined means the browser has no crsSignInState cookie.
    // query: what follows the ? in the address.
    const notMatching = [
      {
        name: 'no clientState in the address',
        cookie: startedValue,
        query: '',
      },
      {
        name: 'a clientState that differs from the cookie',
        cookie: startedValue,
        query: 'clientState=' + otherValue,
      },
      {
        name: 'a clientState that is only the start of the cookie',
        cookie: startedValue,
        query: 'clientState=' + startedValue.slice(0, -1),
      },
      {
        name: 'a clientState that differs from the cookie only by letter case',
        cookie: startedValue,
        query: 'clientState=' + startedValue.toLowerCase(),
      },
      {
        name: 'a clientState but no cookie',
        cookie: undefined,
        query: 'clientState=' + startedValue,
      },
      {
        name: 'no clientState and no cookie',
        cookie: undefined,
        query: '',
      },
      {
        name: 'an empty clientState and an empty cookie',
        cookie: '',
        query: 'clientState=',
      },
      {
        name: 'an empty clientState and no cookie',
        cookie: undefined,
        query: 'clientState=',
      },
      {
        name: 'no clientState and an empty cookie',
        cookie: '',
        query: '',
      },
    ];

    notMatching.forEach(({ name, cookie, query }) => {
      describe('with ' + name, () => {
        beforeEach(() => {
          if (cookie !== undefined) {
            writeCookie('crsSignInState', cookie);
          }
        });

        describe('in a browser with no session', () => {
          beforeEach(() => {
            land(query);
          });

          it('does not start a session', () => {
            expect(readCookie('crsToken')).toBeUndefined();
            expect(readCookie('crsAuthProviderType')).toBeUndefined();
          });

          it('does not ask for a profile with the token from the address', () => {
            expect(profileRequestTokens).toEqual([]);
          });

          it('sends the browser to / with auth_error=staleAuthentication', () => {
            expect($location.path()).toBe('/');
            expect($location.search().auth_error).toBe('staleAuthentication');
          });

          it('asks the visitor to sign in again', () => {
            expect(loginDialog.show).toHaveBeenCalledWith(
              jasmine.objectContaining({ authError: couldNotComplete }),
            );
          });
        });

        describe('in a browser that already has a session', () => {
          beforeEach(() => {
            writeCookie('crsToken', 'existing-session');
            writeCookie('crsAuthProviderType', 'FACEBOOK');
            land(query);
          });

          it('keeps the existing session exactly as it was', () => {
            expect(readCookie('crsToken')).toBe('existing-session');
            expect(readCookie('crsAuthProviderType')).toBe('FACEBOOK');
          });

          it('does not ask for a profile with the token from the address', () => {
            expect(profileRequestTokens).not.toContain(urlToken);
            profileRequestTokens.forEach((token) => {
              expect(token).toBe('existing-session');
            });
          });

          it('sends the browser to / with auth_error=staleAuthentication', () => {
            expect($location.path()).toBe('/');
            expect($location.search().auth_error).toBe('staleAuthentication');
          });

          it('does not ask the visitor to sign in again', () => {
            expect(loginDialog.show).not.toHaveBeenCalled();
          });
        });
      });
    });

    it('goes to / and not to the intended page', () => {
      writeCookie('crsSignInState', startedValue);
      writeCookie('intendedRoute', '/help');
      land('clientState=' + otherValue);

      expect($location.path()).toBe('/');
      expect($location.search().auth_error).toBe('staleAuthentication');
      expect(readCookie('crsToken')).toBeUndefined();
    });

    it('does not show the staff warning', () => {
      writeCookie('crsSignInState', startedValue);
      land('staffLoginWarning=true&clientState=' + otherValue);

      expect(staffLoginWarning.show).not.toHaveBeenCalled();
      expect(readCookie('crsToken')).toBeUndefined();
    });
  });
});
