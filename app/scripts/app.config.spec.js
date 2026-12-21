import 'angular-mocks';

describe('Route: /auth/:token', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  // The value this browser made when it started the sign in
  const startedState = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4';
  const otherState = 'ffffffffffffffffffffffffffffffffffffffffffffffff';

  let $injector,
    $location,
    $rootScope,
    $q,
    $cookies,
    ProfileCache,
    staffLoginWarning,
    loginDialog,
    signIn;

  const removeSignInCookies = () => {
    $cookies.remove('crsToken');
    $cookies.remove('crsAuthProviderType');
    $cookies.remove('intendedRoute');
    $cookies.remove('regType');
    $cookies.remove('crsSignInState', { path: '/' });
  };

  beforeEach(inject((
    _$injector_,
    _$location_,
    _$rootScope_,
    _$q_,
    _$cookies_,
    $route,
    $httpBackend,
    MinistriesCache,
  ) => {
    $injector = _$injector_;
    $location = _$location_;
    $rootScope = _$rootScope_;
    $q = _$q_;
    $cookies = _$cookies_;
    removeSignInCookies();
    ProfileCache = $injector.get('ProfileCache');
    staffLoginWarning = $injector.get('staffLoginWarning');
    spyOn(staffLoginWarning, 'show');
    // The app asks the visitor to sign in again after a sign in that did not finish
    loginDialog = $injector.get('loginDialog');
    spyOn(loginDialog, 'show');
    spyOn(ProfileCache, 'getCache').and.returnValue(
      $q.resolve({ authProviderType: 'GOOGLE' }),
    );
    signIn = $route.routes['/auth/:token'].resolve.redirectToIntendedRoute;

    // MinistryAdminsCache reloads when the auth token changes
    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);
  }));

  afterEach(() => {
    removeSignInCookies();
  });

  const startSignIn = (state = startedState) => {
    $cookies.put('crsSignInState', state, { path: '/' });
  };

  // Lands on /auth/token-123 with the given query params
  const runSignIn = (params) => {
    $location.path('/auth/token-123').search(params);
    $injector.invoke(signIn, null, {
      $route: { current: { params: { token: 'token-123', ...params } } },
    });
    $rootScope.$digest();
  };

  describe('when clientState matches the sign in this browser started', () => {
    beforeEach(() => {
      startSignIn();
    });

    it('stores the token and the provider type from the profile', () => {
      runSignIn({ clientState: startedState });

      expect($cookies.get('crsToken')).toBe('token-123');
      expect($rootScope.crsToken).toBe('token-123');
      expect($cookies.get('crsAuthProviderType')).toBe('GOOGLE');
    });

    it('uses up the sign in state', () => {
      runSignIn({ clientState: startedState });

      expect($cookies.get('crsSignInState')).toBeUndefined();
    });

    it('goes home with clientState taken out of the address', () => {
      runSignIn({ clientState: startedState });

      expect($location.path()).toBe('/');
      expect($location.search()).toEqual({});
    });

    it('goes to the intended route', () => {
      $cookies.put('intendedRoute', '/eventDashboard');

      runSignIn({ clientState: startedState });

      expect($location.path()).toBe('/eventDashboard');
      expect($location.search()).toEqual({});
    });

    it('keeps regType and drops clientState on the way to the intended route', () => {
      $cookies.put('intendedRoute', '/register/event-1/page/');
      $cookies.put('regType', 'reg-type-1');

      runSignIn({ clientState: startedState });

      expect($location.path()).toBe('/register/event-1/page/');
      expect($location.search()).toEqual({ regType: 'reg-type-1' });
      expect($cookies.get('regType')).toBeUndefined();
    });

    it('replaces an older session', () => {
      $cookies.put('crsToken', 'older-token');
      $cookies.put('crsAuthProviderType', 'RELAY');

      runSignIn({ clientState: startedState });

      expect($cookies.get('crsToken')).toBe('token-123');
      expect($cookies.get('crsAuthProviderType')).toBe('GOOGLE');
    });

    it('warns staff flagged by the API about their login provider', () => {
      runSignIn({ clientState: startedState, staffLoginWarning: 'true' });

      expect(staffLoginWarning.show).toHaveBeenCalledWith('GOOGLE');

      expect($location.search().staffLoginWarning).toBeUndefined();
      expect($location.path()).toBe('/');
    });

    it('does not warn when the API did not flag the login', () => {
      runSignIn({ clientState: startedState });

      expect(staffLoginWarning.show).not.toHaveBeenCalled();
      expect($location.path()).toBe('/');
    });

    it('drops the token when the profile does not load', () => {
      ProfileCache.getCache.and.returnValue($q.reject());

      runSignIn({ clientState: startedState });

      expect($cookies.get('crsToken')).toBeUndefined();
      expect($location.path()).toBe('/');
    });
  });

  describe('when clientState does not match', () => {
    // Each case: [what it is, the cookie this browser holds, the query params]
    const mismatches = [
      ['a different value', startedState, { clientState: otherState }],
      ['no clientState in the address', startedState, {}],
      ['an empty clientState', startedState, { clientState: '' }],
      [
        'the right value given twice',
        startedState,
        { clientState: [startedState, startedState] },
      ],
      [
        'a value that only starts the same',
        startedState,
        { clientState: startedState.slice(0, -1) },
      ],
      ['no sign in started here', undefined, { clientState: startedState }],
      ['no sign in started here and no clientState', undefined, {}],
    ];

    mismatches.forEach(([name, cookie, params]) => {
      describe('with ' + name, () => {
        beforeEach(() => {
          if (cookie) {
            startSignIn(cookie);
          }
        });

        it('does not start a session', () => {
          runSignIn(params);

          expect($cookies.get('crsToken')).toBeUndefined();
          expect($rootScope.crsToken).toBeUndefined();
          expect($cookies.get('crsAuthProviderType')).toBeUndefined();
          expect(ProfileCache.getCache).not.toHaveBeenCalled();
        });

        it('goes home with only the stale sign in error in the address', () => {
          $cookies.put('intendedRoute', '/eventDashboard');

          runSignIn({ ...params, staffLoginWarning: 'true' });

          expect($location.path()).toBe('/');
          expect($location.search()).toEqual({
            auth_error: 'staleAuthentication',
          });

          expect($location.url()).not.toContain('token-123');
          expect(staffLoginWarning.show).not.toHaveBeenCalled();
          expect(loginDialog.show).toHaveBeenCalledOnceWith({
            authError: 'Your sign in could not be completed. Please try again.',
          });
        });

        it('leaves an existing session alone', () => {
          $cookies.put('crsToken', 'existing-token');
          $cookies.put('crsAuthProviderType', 'RELAY');
          $rootScope.crsToken = 'existing-token';

          runSignIn(params);

          expect($cookies.get('crsToken')).toBe('existing-token');
          expect($rootScope.crsToken).toBe('existing-token');
          expect($cookies.get('crsAuthProviderType')).toBe('RELAY');
          expect(ProfileCache.getCache).not.toHaveBeenCalled();
          expect(loginDialog.show).not.toHaveBeenCalled();
        });

        it('does not use up the sign in state this browser holds', () => {
          runSignIn(params);

          expect($cookies.get('crsSignInState')).toBe(cookie);
        });
      });
    });
  });
});

describe('Route: /logout', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  afterEach(inject(($cookies) => {
    $cookies.remove('crsToken');
    $cookies.remove('crsAuthProviderType');
  }));

  it('clears the session and logs out of the provider', inject((
    $injector,
    $route,
    $q,
    $cookies,
    $httpBackend,
    MinistriesCache,
    ProfileCache,
    logoutService,
  ) => {
    // MinistryAdminsCache reloads when the auth token changes
    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);
    $httpBackend.whenGET('auth/logout').respond(200, {});
    $cookies.put('crsToken', 'token-123');
    $cookies.put('crsAuthProviderType', 'GOOGLE');
    spyOn(ProfileCache, 'clearCache');
    spyOn(logoutService, 'logoutFormProviders');

    let redirect;
    $injector
      .invoke($route.routes['/logout'].resolveRedirectTo)
      .then((path) => {
        redirect = path;
      });
    $httpBackend.flush();

    expect($cookies.get('crsToken')).toBeUndefined();
    expect($cookies.get('crsAuthProviderType')).toBeUndefined();
    expect(ProfileCache.clearCache).toHaveBeenCalledWith();
    expect(logoutService.logoutFormProviders).toHaveBeenCalledWith(
      jasmine.objectContaining({ data: {} }),
    );

    expect(redirect).toBe('/');
  }));
});

describe('Environment', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  const stagingApi = {
    apiUrl: 'https://api.stage.eventregistrationtool.com/eventhub-api/rest/',
    tsysEnvironment: 'staging',
  };

  // Which host gets which environment is tested in hostEnvironment.test.ts.
  // This pins what each environment talks to.
  it('sends only production to the production API and payments', inject((
    envService,
  ) => {
    expect(envService.data.vars).toEqual({
      development: stagingApi,
      preview: stagingApi,
      staging: stagingApi,
      production: {
        apiUrl: 'https://api.eventregistrationtool.com/eventhub-api/rest/',
        tsysEnvironment: 'production',
      },
    });
  }));

  it('picks the environment from the hostname', inject((envService) => {
    // Karma serves the tests from localhost.
    expect(window.location.hostname).toBe('localhost');
    expect(envService.get()).toBe('development');
  }));
});
