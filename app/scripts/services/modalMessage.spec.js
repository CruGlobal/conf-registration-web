import 'angular-mocks';

describe('Service: modalMessage', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let modalMessage, $rootScope, $uibModalStack, page;
  beforeEach(inject((
    _modalMessage_,
    _$rootScope_,
    _$uibModalStack_,
    $document,
  ) => {
    modalMessage = _modalMessage_;
    $rootScope = _$rootScope_;
    $uibModalStack = _$uibModalStack_;
    page = $document[0];
    removeModalNodes();
    delete window.__marker;
  }));

  // Specs run in random order, and a modal left on the page by another spec
  // would be mistaken for the one under test
  const removeModalNodes = () => {
    page
      .querySelectorAll('.modal, .modal-backdrop')
      .forEach((node) => node.remove());
    page.body.classList.remove('modal-open');
  };

  afterEach(() => {
    // Stop any image in a modal from reporting a load result after the test
    page
      .querySelectorAll('.modal [onerror]')
      .forEach((node) => node.removeAttribute('onerror'));

    $uibModalStack.dismissAll();
    $rootScope.$digest();

    // Remove anything the modal left on the page
    removeModalNodes();
    delete window.__marker;
  });

  const modal = () => page.querySelector('.modal');
  const modalBody = () => page.querySelector('.modal .modal-body');

  // Tell every image in the modal that it could not load
  const reportImageLoadFailures = () => {
    modal()
      .querySelectorAll('img')
      .forEach((img) => img.dispatchEvent(new Event('error')));
  };

  const formattedMessage =
    '<p>First line<br>Child&#39;s age</p><strong>Important</strong>' +
    '<ul><li>One</li><li>Two</li></ul>' +
    '<a href="https://example.org/help">the help page</a>';

  const expectFormattedMessage = () => {
    const body = modalBody();

    expect(body.querySelector('strong').textContent).toBe('Important');
    expect(body.querySelectorAll('br').length).toBe(1);
    expect(
      Array.from(body.querySelectorAll('ul li')).map((li) => li.textContent),
    ).toEqual(['One', 'Two']);

    expect(body.querySelector('a').getAttribute('href')).toBe(
      'https://example.org/help',
    );

    expect(body.textContent).toContain("Child's age");
  };

  const mixedMessage =
    'Title <b id="m1">bold</b><img src="x" onerror="window.__marker = 1">' +
    '<span onclick="window.__marker = 2">Details</span>' +
    '<script>window.__marker = 3</script>';

  // The sanitizer keeps the text and the formatting and drops the rest
  const expectSanitizedMixedMessage = () => {
    reportImageLoadFailures();

    expect(modalBody().querySelector('b').textContent).toBe('bold');
    expect(modalBody().textContent).toContain('Title bold');
    expect(modalBody().textContent).toContain('Details');
    expect(modal().querySelector('[id="m1"]')).toBeNull();
    expect(modal().querySelectorAll('[onerror]').length).toBe(0);
    expect(modal().querySelectorAll('[onclick]').length).toBe(0);
    expect(modal().querySelectorAll('script').length).toBe(0);
    expect(window.__marker).toBeUndefined();
  };

  describe('error()', () => {
    it('shows the message with the default title and button', () => {
      modalMessage.error('Something went wrong');
      $rootScope.$digest();

      expect(modal().querySelector('.modal-header h4').textContent).toBe(
        'Error',
      );

      expect(modalBody().textContent.trim()).toBe('Something went wrong');
      expect(
        modal().querySelector('.modal-footer button').textContent.trim(),
      ).toBe('Ok');
    });

    it('shows the given title and button text', () => {
      modalMessage.error({
        title: 'Heads up',
        message: 'Message',
        okString: 'Got it',
      });
      $rootScope.$digest();

      expect(modal().querySelector('.modal-header h4').textContent).toBe(
        'Heads up',
      );

      expect(
        modal().querySelector('.modal-footer button').textContent.trim(),
      ).toBe('Got it');
    });

    it('keeps safe formatting, links and HTML entities in the message', () => {
      modalMessage.error({ message: formattedMessage });
      $rootScope.$digest();

      expectFormattedMessage();
    });

    it('sends the message through the HTML sanitizer', () => {
      modalMessage.error({ message: mixedMessage });
      $rootScope.$digest();

      expectSanitizedMixedMessage();
    });

    it('sends a plain string message through the HTML sanitizer', () => {
      modalMessage.error(mixedMessage);
      $rootScope.$digest();

      expectSanitizedMixedMessage();
    });

    it('renders each item of an array message as text', () => {
      modalMessage.error({
        title: 'Please fix these',
        message: ['First issue', 'Second <b>issue</b>', 'Child&#39;s age'],
      });
      $rootScope.$digest();

      expect(
        Array.from(modalBody().querySelectorAll('ul li')).map(
          (li) => li.textContent,
        ),
      ).toEqual(['First issue', 'Second <b>issue</b>', 'Child&#39;s age']);

      expect(modalBody().querySelector('li b')).toBeNull();
      expect(modalBody().querySelector('p')).toBeNull();
    });

    it('does not open while the login modal is open', () => {
      $rootScope.loginModalOpen = true;
      modalMessage.error('Something went wrong');
      $rootScope.$digest();

      expect(modal()).toBeNull();
    });
  });

  describe('info()', () => {
    it('shows the message with the default title', () => {
      modalMessage.info('<strong>Done</strong> for now');
      $rootScope.$digest();

      expect(modal().querySelector('.modal-header h4').textContent).toBe(
        'Info',
      );

      expect(modalBody().querySelector('strong').textContent).toBe('Done');
    });

    it('sends the message through the HTML sanitizer', () => {
      modalMessage.info({ title: 'Preview', message: mixedMessage });
      $rootScope.$digest();

      expectSanitizedMixedMessage();
    });
  });

  describe('confirm()', () => {
    it('keeps safe formatting, links and HTML entities in the question', () => {
      modalMessage
        .confirm({ title: 'Sure?', question: formattedMessage })
        .catch(() => {});
      $rootScope.$digest();

      expectFormattedMessage();
    });

    it('sends the question through the HTML sanitizer', () => {
      modalMessage
        .confirm({ title: 'Sure?', question: mixedMessage })
        .catch(() => {});
      $rootScope.$digest();

      expectSanitizedMixedMessage();
    });

    it('resolves when the yes button is clicked', () => {
      const onYes = jasmine.createSpy('onYes');
      const onNo = jasmine.createSpy('onNo');
      modalMessage
        .confirm({ title: 'Sure?', question: 'Go?', yesString: 'Go' })
        .then(onYes, onNo);
      $rootScope.$digest();

      const yesButton = modal().querySelector('.modal-footer .btn-danger');

      expect(yesButton.textContent.trim()).toBe('Go');

      yesButton.click();
      $rootScope.$digest();

      expect(onYes).toHaveBeenCalledWith(undefined);
      expect(onNo).not.toHaveBeenCalled();
    });

    it('rejects when the no button is clicked', () => {
      const onYes = jasmine.createSpy('onYes');
      const onNo = jasmine.createSpy('onNo');
      modalMessage
        .confirm({ title: 'Sure?', question: 'Go?' })
        .then(onYes, onNo);
      $rootScope.$digest();

      modal().querySelector('.modal-footer .btn-default').click();
      $rootScope.$digest();

      expect(onYes).not.toHaveBeenCalled();
      expect(onNo).toHaveBeenCalledWith(undefined);
    });

    it('rejects without opening while the login modal is open', () => {
      const onNo = jasmine.createSpy('onNo');
      $rootScope.loginModalOpen = true;
      modalMessage.confirm({ title: 'Sure?', question: 'Go?' }).catch(onNo);
      $rootScope.$digest();

      expect(modal()).toBeNull();
      expect(onNo).toHaveBeenCalledWith(undefined);
    });
  });
});
