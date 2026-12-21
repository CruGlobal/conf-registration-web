import 'angular-mocks';

describe('Service: loginDialog', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let loginDialog, $rootScope, $uibModal, deferred;
  beforeEach(inject((_loginDialog_, _$rootScope_, $q, _$uibModal_) => {
    loginDialog = _loginDialog_;
    $rootScope = _$rootScope_;
    $uibModal = _$uibModal_;

    spyOn($uibModal, 'open').and.callFake(() => {
      deferred = $q.defer();
      return {
        result: deferred.promise,
      };
    });
  }));

  describe('show()', () => {
    it('should not open another modal when the first modal is open', () => {
      loginDialog.show({});
      loginDialog.show({});

      expect($uibModal.open).toHaveBeenCalledTimes(1);
    });

    it('should open another modal with the first modal is closed', () => {
      loginDialog.show({});

      expect($uibModal.open).toHaveBeenCalledTimes(1);

      deferred.resolve();
      $rootScope.$digest();

      loginDialog.show({});

      expect($uibModal.open).toHaveBeenCalledTimes(2);
    });

    it('should set loginModalOpen to true while modal is open', () => {
      expect($rootScope.loginModalOpen).toBeUndefined();

      loginDialog.show({});

      expect($rootScope.loginModalOpen).toBe(true);

      deferred.resolve();
      $rootScope.$digest();

      expect($rootScope.loginModalOpen).toBe(false);
    });
  });
});

describe('Service: loginDialog sign in links', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  const existingState = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4';

  let loginDialog, $rootScope, $cookies, $document, $uibModalStack, apiUrl;

  // Close the dialog and take out anything it left on the page
  const removeDialog = () => {
    $uibModalStack.dismissAll();
    $rootScope.$digest();
    $document[0]
      .querySelectorAll('.modal, .modal-backdrop')
      .forEach((node) => node.remove());
    $document[0].body.classList.remove('modal-open');
  };

  beforeEach(inject((
    _loginDialog_,
    _$rootScope_,
    _$cookies_,
    _$document_,
    _$uibModalStack_,
    envService,
  ) => {
    loginDialog = _loginDialog_;
    $rootScope = _$rootScope_;
    $cookies = _$cookies_;
    $document = _$document_;
    $uibModalStack = _$uibModalStack_;
    apiUrl = envService.read('apiUrl');
    removeDialog();
    $cookies.remove('crsSignInState', { path: '/' });
  }));

  afterEach(() => {
    removeDialog();
    $cookies.remove('crsSignInState', { path: '/' });
  });

  // Opens the dialog without the Google button, which makes its own request.
  const openDialog = () => {
    loginDialog.show({ googleLogin: false });
    $rootScope.$digest();
  };

  const signInLink = (title) => {
    const links = $document[0].querySelectorAll(
      '.modal a.signin-button[title="' + title + '"]',
    );

    expect(links.length).toBe(1);

    return links[0].getAttribute('href');
  };

  it('makes a sign in state when the dialog opens', () => {
    expect($cookies.get('crsSignInState')).toBeUndefined();

    openDialog();

    expect($cookies.get('crsSignInState')).toMatch(/^[0-9a-f]{48}$/);
  });

  it('sends the sign in state as clientState on the Okta link', () => {
    openDialog();

    expect(signInLink('Okta')).toBe(
      apiUrl +
        'auth/okta/authorization?clientUrl=' +
        window.location.origin +
        '&clientState=' +
        $cookies.get('crsSignInState'),
    );
  });

  it('sends the sign in state as clientState on the Facebook link', () => {
    openDialog();

    expect(signInLink('Facebook')).toBe(
      apiUrl +
        'auth/facebook/authorization?clientUrl=' +
        window.location.origin +
        '&clientState=' +
        $cookies.get('crsSignInState'),
    );
  });

  it('uses a sign in state the browser already holds', () => {
    $cookies.put('crsSignInState', existingState, { path: '/' });

    openDialog();

    expect($cookies.get('crsSignInState')).toBe(existingState);
    expect(signInLink('Okta')).toContain('&clientState=' + existingState);
    expect(signInLink('Facebook')).toContain('&clientState=' + existingState);
  });

  it('keeps the same sign in state when the dialog opens again', () => {
    openDialog();
    const first = $cookies.get('crsSignInState');
    removeDialog();
    openDialog();

    expect($cookies.get('crsSignInState')).toBe(first);
    expect(signInLink('Okta')).toContain('&clientState=' + first);
  });
});
