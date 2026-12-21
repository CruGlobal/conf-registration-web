import 'angular-mocks';

// Modal messages go through the HTML sanitizer before they are shown.
// These tests open the real modals and look at what is rendered on the page.
describe('AUD-160 modalMessage rendering', () => {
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
    delete window.__marker;
  }));

  afterEach(() => {
    // Stop any image in a modal from reporting a load result after the test
    page
      .querySelectorAll('.modal [onerror]')
      .forEach((node) => node.removeAttribute('onerror'));

    $uibModalStack.dismissAll();
    $rootScope.$digest();

    // Remove anything the modal left on the page
    page
      .querySelectorAll('.modal, .modal-backdrop')
      .forEach((node) => node.remove());
    page.body.classList.remove('modal-open');
    delete window.__marker;
  });

  const modal = () => page.querySelector('.modal');
  const modalBody = () => page.querySelector('.modal .modal-body');

  const openError = (options) => {
    modalMessage.error(options);
    $rootScope.$digest();
  };

  const openInfo = (options) => {
    modalMessage.info(options);
    $rootScope.$digest();
  };

  const openConfirm = (question) => {
    // The modal is dismissed in afterEach, which rejects this promise
    modalMessage.confirm({ title: 'Please confirm', question }).catch(() => {});
    $rootScope.$digest();
  };

  // Tell every image in the modal that it could not load
  const reportImageLoadFailures = () => {
    modal()
      .querySelectorAll('img')
      .forEach((img) => img.dispatchEvent(new Event('error')));
  };

  const mixedMessage =
    'Title <b id="m1">bold</b><img src="x" onerror="window.__marker = 1">';

  const openers = [
    { name: 'error()', open: (message) => openError({ message }) },
    {
      name: 'error() with a plain string',
      open: (message) => openError(message),
    },
    { name: 'info()', open: (message) => openInfo({ message }) },
    { name: 'confirm()', open: (message) => openConfirm(message) },
  ];

  openers.forEach(({ name, open }) => {
    describe(name, () => {
      it('opens a modal with a body', () => {
        open('Plain message');

        expect(modalBody()).not.toBeNull();
        expect(modalBody().textContent).toContain('Plain message');
      });

      it('keeps safe formatting in the message', () => {
        open(
          '<p>First line<br>Second line</p><strong>Important</strong><ul><li>One</li><li>Two</li></ul>',
        );

        const body = modalBody();

        expect(body.querySelector('strong').textContent).toBe('Important');
        expect(body.querySelectorAll('br').length).toBe(1);
        expect(
          Array.from(body.querySelectorAll('ul li')).map(
            (li) => li.textContent,
          ),
        ).toEqual(['One', 'Two']);

        expect(body.textContent).toContain('First line');
        expect(body.textContent).toContain('Second line');
      });

      it('keeps a plain link in the message', () => {
        open('Read <a href="https://example.org/help">the help page</a>.');

        const link = modalBody().querySelector('a');

        expect(link).not.toBeNull();
        expect(link.getAttribute('href')).toBe('https://example.org/help');
        expect(link.textContent).toBe('the help page');
      });

      it('shows HTML entities as their characters', () => {
        open('Child&#39;s age &amp; grade');

        expect(modalBody().textContent).toContain("Child's age & grade");
        expect(modalBody().textContent).not.toContain('&#39;');
      });

      it('keeps the bold text of a mixed message', () => {
        open(mixedMessage);

        expect(modalBody().querySelector('b').textContent).toBe('bold');
        expect(modalBody().textContent).toContain('Title bold');
      });

      it('does not render id attributes from the message', () => {
        open(mixedMessage);

        expect(modalBody().querySelector('b')).not.toBeNull();
        expect(modal().querySelector('[id="m1"]')).toBeNull();
        expect(modalBody().querySelectorAll('p [id]').length).toBe(0);
      });

      it('does not render event handler attributes from the message', () => {
        open(
          mixedMessage + '<span onclick="window.__marker = 2">Details</span>',
        );

        expect(modalBody().textContent).toContain('Details');
        expect(modal().querySelectorAll('[onerror]').length).toBe(0);
        expect(modal().querySelectorAll('[onclick]').length).toBe(0);
      });

      it('does not run code from the message', () => {
        open(mixedMessage);
        reportImageLoadFailures();

        expect(modalBody().textContent).toContain('Title bold');
        expect(window.__marker).toBeUndefined();
      });

      it('does not render script elements from the message', () => {
        open('Before<script>window.__marker = 3</script> after');

        expect(modalBody().textContent).toContain('Before');
        expect(modalBody().textContent).toContain('after');
        expect(modal().querySelectorAll('script').length).toBe(0);
        expect(window.__marker).toBeUndefined();
      });
    });
  });

  describe('array messages', () => {
    it('renders each item as text in a list', () => {
      openError({
        title: 'Please fix these',
        message: ['First issue', 'Second <b>issue</b>', 'Child&#39;s age'],
      });

      const items = Array.from(modalBody().querySelectorAll('ul li'));

      expect(items.map((li) => li.textContent)).toEqual([
        'First issue',
        'Second <b>issue</b>',
        'Child&#39;s age',
      ]);

      expect(modalBody().querySelector('li b')).toBeNull();
      expect(modalBody().querySelector('p')).toBeNull();
    });
  });

  describe('the rest of the modal', () => {
    it('shows the title and button text for error()', () => {
      openError({ title: 'Heads up', message: 'Message', okString: 'Got it' });

      expect(modal().querySelector('.modal-header h4').textContent).toBe(
        'Heads up',
      );

      expect(
        modal().querySelector('.modal-footer button').textContent.trim(),
      ).toBe('Got it');
    });

    it('resolves confirm() when the yes button is clicked', () => {
      const onYes = jasmine.createSpy('onYes');
      modalMessage
        .confirm({ title: 'Sure?', question: '<strong>Really</strong> go?' })
        .then(onYes);
      $rootScope.$digest();

      expect(modalBody().querySelector('strong').textContent).toBe('Really');

      modal().querySelector('.modal-footer .btn-danger').click();
      $rootScope.$digest();

      expect(onYes).toHaveBeenCalledWith(undefined);
    });
  });
});
