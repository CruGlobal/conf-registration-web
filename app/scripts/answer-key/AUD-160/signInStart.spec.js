/* global Promise, Proxy, Reflect */
import 'angular-mocks';
import {
  queryParam,
  readCookie,
  removeSignInCookies,
  signInStatePattern,
  writeCookie,
} from './helpers';

// AUD-160 criteria 1 to 5: every way of starting a sign in carries a value
// that this browser keeps in the crsSignInState cookie.

const keptValue = 'kept-value_0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ';

describe('AUD-160 starting a sign in from the dialog', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let loginDialog, $rootScope, $httpBackend, $uibModalStack, $document, apiUrl;
  let googleRequests;

  beforeEach(() => {
    removeSignInCookies();
  });

  beforeEach(inject((
    _loginDialog_,
    _$rootScope_,
    _$httpBackend_,
    _$uibModalStack_,
    _$document_,
    envService,
  ) => {
    $document = _$document_;
    loginDialog = _loginDialog_;
    $rootScope = _$rootScope_;
    $httpBackend = _$httpBackend_;
    $uibModalStack = _$uibModalStack_;
    apiUrl = envService.read('apiUrl');

    // Answer with no Google settings so the component never loads the Google
    // script. Keep each address that was asked for.
    googleRequests = [];
    $httpBackend
      .whenGET((url) => {
        const isGoogleStart = /auth\/google\/authorization/.test(url);
        if (isGoogleStart) {
          googleRequests.push(url);
        }
        return isGoogleStart;
      })
      .respond(200, { googleNonce: '', clientId: '' });
  }));

  const closeDialog = () => {
    $uibModalStack.dismissAll();
    $rootScope.$digest();
  };

  afterEach(() => {
    closeDialog();
    $document[0]
      .querySelectorAll('.modal, .modal-backdrop')
      .forEach((node) => node.remove());
    $document[0].body.classList.remove('modal-open');
    removeSignInCookies();
  });

  const openDialog = (options) => {
    loginDialog.show(options);
    $rootScope.$digest();
  };

  const signInLink = (provider) => {
    const links = $document[0].querySelectorAll(
      'a[href*="auth/' + provider + '/authorization"]',
    );

    expect(links.length).toBe(1);

    return links[0].getAttribute('href');
  };

  const addressWithoutQuery = (address) => address.split('?')[0];

  // The Google button is a React component, so its request starts a moment
  // after the dialog opens.
  const waitForGoogleRequest = async () => {
    for (let tries = 0; tries < 100 && !googleRequests.length; tries++) {
      // A real wait is needed here: the $timeout service is a test double.
      // eslint-disable-next-line angular/timeout-service
      await new Promise((resolve) => setTimeout(resolve, 20));
      $rootScope.$digest();
    }
    if (googleRequests.length) {
      $httpBackend.flush();
    }
  };

  describe('criterion 1: opening the dialog gives the browser a crsSignInState cookie', () => {
    it('sets a cookie of at least 32 characters from A-Z a-z 0-9 _ -', () => {
      expect(readCookie('crsSignInState')).toBeUndefined();

      openDialog({ googleLogin: false });

      expect(readCookie('crsSignInState')).toMatch(signInStatePattern);
    });

    it('sets the cookie whichever sign in services the event offers', () => {
      openDialog({
        relayLogin: false,
        facebookLogin: false,
        googleLogin: false,
        status401: true,
      });

      expect(readCookie('crsSignInState')).toMatch(signInStatePattern);
    });

    it('gives a different value each time a browser with no cookie opens the dialog', () => {
      const values = [];
      for (let visit = 0; visit < 5; visit++) {
        removeSignInCookies();
        openDialog({ googleLogin: false });
        values.push(readCookie('crsSignInState'));
        closeDialog();
      }

      values.forEach((value) => {
        expect(value).toMatch(signInStatePattern);
      });

      expect(_.uniq(values).length).toBe(5);
    });
  });

  describe('criterion 2: the Okta and Facebook links carry the cookie value', () => {
    it('adds clientState to the Okta link and keeps its address and clientUrl', () => {
      openDialog({ googleLogin: false });
      const href = signInLink('okta');

      expect(addressWithoutQuery(href)).toBe(
        apiUrl + 'auth/okta/authorization',
      );

      expect(queryParam(href, 'clientUrl')).toBe(window.location.origin);
      expect(readCookie('crsSignInState')).toMatch(signInStatePattern);
      expect(queryParam(href, 'clientState')).toBe(
        readCookie('crsSignInState'),
      );
    });

    it('adds clientState to the Facebook link and keeps its address and clientUrl', () => {
      openDialog({ googleLogin: false });
      const href = signInLink('facebook');

      expect(addressWithoutQuery(href)).toBe(
        apiUrl + 'auth/facebook/authorization',
      );

      expect(queryParam(href, 'clientUrl')).toBe(window.location.origin);
      expect(readCookie('crsSignInState')).toMatch(signInStatePattern);
      expect(queryParam(href, 'clientState')).toBe(
        readCookie('crsSignInState'),
      );
    });

    it('has only clientUrl and clientState in each link query', () => {
      openDialog({ googleLogin: false });

      ['okta', 'facebook'].forEach((provider) => {
        const params = new URL(signInLink(provider)).searchParams;

        expect(Array.from(params.keys()).sort()).toEqual([
          'clientState',
          'clientUrl',
        ]);
      });
    });
  });

  describe('criterion 3: a crsSignInState cookie that already exists is kept', () => {
    it('does not replace the cookie when the dialog opens', () => {
      writeCookie('crsSignInState', keptValue);

      openDialog({ googleLogin: false });

      expect(readCookie('crsSignInState')).toBe(keptValue);
    });

    it('uses the existing value in the Okta and Facebook links', () => {
      writeCookie('crsSignInState', keptValue);

      openDialog({ googleLogin: false });

      expect(queryParam(signInLink('okta'), 'clientState')).toBe(keptValue);
      expect(queryParam(signInLink('facebook'), 'clientState')).toBe(keptValue);
    });

    it('keeps the same value when the dialog is closed and opened again', () => {
      openDialog({ googleLogin: false });
      const first = readCookie('crsSignInState');
      closeDialog();
      openDialog({ googleLogin: false });

      expect(first).toMatch(signInStatePattern);
      expect(readCookie('crsSignInState')).toBe(first);
      expect(queryParam(signInLink('okta'), 'clientState')).toBe(first);
    });
  });

  describe('criterion 4: the Google sign in request carries the cookie value', () => {
    it('sends clientState with the value of a new cookie', async () => {
      openDialog({ relayLogin: false, facebookLogin: false });
      await waitForGoogleRequest();

      expect(googleRequests.length).toBe(1);
      expect(readCookie('crsSignInState')).toMatch(signInStatePattern);
      expect(queryParam(googleRequests[0], 'clientState')).toBe(
        readCookie('crsSignInState'),
      );
    });

    it('sends clientState with the value of a cookie that already exists', async () => {
      writeCookie('crsSignInState', keptValue);

      openDialog({});
      await waitForGoogleRequest();

      expect(googleRequests.length).toBe(1);
      expect(queryParam(googleRequests[0], 'clientState')).toBe(keptValue);
      expect(readCookie('crsSignInState')).toBe(keptValue);
    });
  });
});

describe('AUD-160 criterion 5: starting a no-login sign in', () => {
  let $rootScope, $httpBackend, $http, apiUrl, fakeLocation;

  beforeEach(() => {
    removeSignInCookies();
  });

  beforeEach(
    angular.mock.module('confRegistrationWebApp', ($provide) => {
      // The real window, except that setting location.href does not leave the
      // test page.
      fakeLocation = {
        href: '',
        origin: window.location.origin,
        protocol: window.location.protocol,
        host: window.location.host,
        hostname: window.location.hostname,
        pathname: '/',
        search: '',
        hash: '',
      };
      $provide.value(
        '$window',
        new Proxy(window, {
          get: (target, property) => {
            if (property === 'location') {
              return fakeLocation;
            }
            const value = Reflect.get(target, property, target);
            return angular.isFunction(value) && !value.prototype
              ? value.bind(target)
              : value;
          },
          set: (target, property, value) =>
            Reflect.set(target, property, value, target),
        }),
      );
    }),
  );

  beforeEach(inject((
    _$rootScope_,
    _$httpBackend_,
    _$http_,
    $q,
    ConfCache,
    MinistriesCache,
    envService,
  ) => {
    $rootScope = _$rootScope_;
    $httpBackend = _$httpBackend_;
    $http = _$http_;
    apiUrl = envService.read('apiUrl');

    // These load when the app has a session.
    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);
    $httpBackend.whenGET('profile').respond(200, {
      authProviderType: 'NONE',
    });

    // An event that offers no sign in services
    spyOn(ConfCache, 'get').and.returnValue(
      $q.resolve({
        relayLogin: false,
        facebookLogin: false,
        googleLogin: false,
      }),
    );
  }));

  afterEach(() => {
    removeSignInCookies();
  });

  const expectNoLoginStartWithCookieValue = () => {
    const state = readCookie('crsSignInState');

    expect(state).toBeTruthy();
    expect(fakeLocation.href).toBe(
      apiUrl + 'auth/none/login?clientState=' + state,
    );
  };

  const visitNoLoginEventPage = () => {
    $rootScope.$broadcast('$routeChangeStart', {
      authorization: { requireLogin: true, allowNoneAuth: true },
      params: { conferenceId: 'event-1' },
    });
    $rootScope.$digest();
  };

  const receive401 = () => {
    $httpBackend.expectGET('payments/payment-1').respond(401, {});
    $http.get('payments/payment-1');
    $httpBackend.flush();
  };

  describe('from a page of an event with no sign in services', () => {
    it('sends the browser to the no-login sign in with clientState from a new cookie', () => {
      visitNoLoginEventPage();

      expectNoLoginStartWithCookieValue();
    });

    it('sends the value of the cookie the browser holds when one already exists', () => {
      writeCookie('crsSignInState', keptValue);
      visitNoLoginEventPage();

      expectNoLoginStartWithCookieValue();
    });
  });

  describe('from a 401 answer while the session is a no-login one', () => {
    beforeEach(() => {
      writeCookie('crsToken', 'no-login-session');
      writeCookie('crsAuthProviderType', 'NONE');
    });

    it('sends the browser to the no-login sign in with clientState from a new cookie', () => {
      receive401();

      expectNoLoginStartWithCookieValue();
    });

    it('sends the value of the cookie the browser holds when one already exists', () => {
      writeCookie('crsSignInState', keptValue);
      receive401();

      expectNoLoginStartWithCookieValue();
    });
  });
});
