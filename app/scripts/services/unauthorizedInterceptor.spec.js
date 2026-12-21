import 'angular-mocks';

describe('Service: unauthorizedInterceptor', () => {
  let unauthorizedInterceptor, $rootScope, $cookies, $window, loginDialog;
  let apiUrl, signInState;

  beforeEach(
    angular.mock.module('confRegistrationWebApp', ($provide) => {
      $provide.value('$window', {
        // $cookies reads and writes through $window.document
        // eslint-disable-next-line angular/document-service
        document: window.document,
        history: { back: jasmine.createSpy('back') },
        location: { href: '' },
      });
      signInState = {
        current: jasmine.createSpy('current').and.returnValue('state-123'),
      };
      $provide.value('signInState', signInState);
    }),
  );

  const removeCookies = () => {
    $cookies.remove('crsToken');
    $cookies.remove('crsAuthProviderType');
    $cookies.remove('intendedRoute');
  };

  beforeEach(inject((
    _unauthorizedInterceptor_,
    _$rootScope_,
    _$cookies_,
    _$window_,
    _loginDialog_,
    envService,
    $q,
    $httpBackend,
    MinistriesCache,
  ) => {
    unauthorizedInterceptor = _unauthorizedInterceptor_;
    $rootScope = _$rootScope_;
    $cookies = _$cookies_;
    $window = _$window_;
    loginDialog = _loginDialog_;
    apiUrl = envService.read('apiUrl');
    spyOn(loginDialog, 'show');
    removeCookies();

    // MinistryAdminsCache reloads when the auth token changes
    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);
  }));

  afterEach(() => {
    removeCookies();
  });

  // Hands the interceptor a failed answer and reports whether it stayed failed
  const respondWith = (status, url = apiUrl + 'payments/payment-1') => {
    const rejection = { status, config: { url } };
    let rejectedWith;
    unauthorizedInterceptor.responseError(rejection).catch((reason) => {
      rejectedWith = reason;
    });
    $rootScope.$digest();

    expect(rejectedWith).toBe(rejection);
  };

  describe('with a no-login session', () => {
    beforeEach(() => {
      $cookies.put('crsToken', 'no-login-token');
      $cookies.put('crsAuthProviderType', 'NONE');
    });

    it('sends the sign in state to the no-login sign in on a 401', () => {
      respondWith(401);

      expect(signInState.current).toHaveBeenCalledTimes(1);
      expect($window.location.href).toBe(
        apiUrl + 'auth/none/login?clientState=state-123',
      );

      expect(loginDialog.show).not.toHaveBeenCalled();
    });

    it('stays on the page for other errors', () => {
      respondWith(403);
      respondWith(500);

      expect($window.location.href).toBe('');
      expect(signInState.current).not.toHaveBeenCalled();
    });

    it('stays on the page when the profile request gets a 401', () => {
      respondWith(401, apiUrl + 'profile');

      expect($window.location.href).toBe('');
      expect(signInState.current).not.toHaveBeenCalled();
    });
  });

  it('shows the dialog and stays on the page on a 401 with a signed in session', () => {
    $cookies.put('crsToken', 'okta-token');
    $cookies.put('crsAuthProviderType', 'RELAY');

    respondWith(401);

    expect($window.location.href).toBe('');
    expect(loginDialog.show).toHaveBeenCalledWith({ status401: true });
  });

  it('does nothing on a 401 without a session', () => {
    respondWith(401);

    expect($window.location.href).toBe('');
    expect(loginDialog.show).not.toHaveBeenCalled();
    expect(signInState.current).not.toHaveBeenCalled();
  });
});
