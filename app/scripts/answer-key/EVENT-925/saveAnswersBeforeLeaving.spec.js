import 'angular-mocks';
import registrationTemplate from 'features/registration/registration.html';

// Answer key for EVENT-925: an answer a registrant has just typed or picked
// must be saved before the registration page moves on, even when they click
// right away, while the question box is still waiting to pass the value along.
// See docs/superpowers/specs/2026-12-03-EVENT-925-save-answers-before-continue-design.md
//
// These tests render the real registration page, type and click like a
// registrant would, and check what is sent to the API and where the page goes.
// They never let the question boxes' wait timers run out before the click.
describe('Answer key EVENT-925: save every answer before the page moves on', () => {
  // Ids get a random part on every run, so no build can special-case them.
  const run = Math.random().toString(16).slice(2, 10).padEnd(8, '0');
  const id = (n) => `${run}-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const conferenceId = id(1);
  const registrationId = id(2);
  const registrantId = id(3);
  const otherRegistrantId = id(4);
  const registrantTypeId = id(5);
  const page1Id = id(11);
  const page2Id = id(12);

  const blockIds = {
    textarea: id(21),
    name: id(22),
    radio: id(23),
    ethnicity: id(24),
    address: id(25),
    page2Text: id(26),
  };
  const answerIds = {
    textarea: id(31),
    name: id(32),
    radio: id(33),
    ethnicity: id(34),
    address: id(35),
    page2Text: id(36),
  };

  const block = (id, pageId, type, position, extra = {}) => ({
    id,
    pageId,
    blockTagType: null,
    title: `${type} ${position}`,
    exportFieldTitle: null,
    type,
    required: false,
    position,
    content: {},
    profileType: null,
    registrantTypes: [],
    rules: [],
    startDateBlockId: null,
    endDateBlockId: null,
    ...extra,
  });

  const buildConference = () => ({
    id: conferenceId,
    name: 'EVENT-925 Answer Key Event',
    abbreviation: 'AK925',
    description: '',
    currency: { currencyCode: 'USD' },
    ministry: null,
    registrationOpen: true,
    manuallyClosed: false,
    useTotalCapacity: false,
    availableCapacity: 100,
    locationName: '',
    locationAddress: '',
    locationCity: 'Orlando',
    locationState: 'FL',
    locationZipCode: '32832',
    locationCountry: 'US',
    registrantTypes: [
      {
        id: registrantTypeId,
        name: 'Attendee',
        cost: 0,
        conferenceId,
        allowedRegistrantTypeSet: [],
        exemptFromConferenceCapacity: false,
      },
    ],
    promotions: [],
    registrationPages: [
      {
        id: page1Id,
        conferenceId,
        title: 'Page One',
        position: 0,
        blocks: [
          block(blockIds.textarea, page1Id, 'textareaQuestion', 0),
          block(blockIds.name, page1Id, 'nameQuestion', 1, {
            profileType: 'NAME',
          }),
          block(blockIds.radio, page1Id, 'radioQuestion', 2, {
            content: {
              choices: [
                { value: 'Red', desc: '' },
                { value: 'Blue', desc: '' },
              ],
              otherOption: { enabled: true },
            },
          }),
          block(blockIds.ethnicity, page1Id, 'ethnicityQuestion', 3),
          block(blockIds.address, page1Id, 'addressQuestion', 4),
        ],
      },
      {
        id: page2Id,
        conferenceId,
        title: 'Page Two',
        position: 1,
        blocks: [block(blockIds.page2Text, page2Id, 'textareaQuestion', 0)],
      },
    ],
  });

  const answer = (key, value, regId = registrantId) => ({
    id: regId === registrantId ? answerIds[key] : `${answerIds[key]}-other`,
    registrantId: regId,
    blockId: blockIds[key],
    value,
  });

  const answersFor = (regId) => [
    answer('textarea', 'old text', regId),
    answer('name', { firstName: 'Old', lastName: 'Name' }, regId),
    answer('radio', 'Red', regId),
    answer('ethnicity', '', regId),
    answer(
      'address',
      {
        address1: '1 Old Street',
        address2: '',
        city: 'Orlando',
        state: 'FL',
        zip: '32832',
        country: 'US',
      },
      regId,
    ),
    answer('page2Text', '', regId),
  ];

  const buildRegistration = () => ({
    id: registrationId,
    conferenceId,
    completed: false,
    primaryRegistrantId: registrantId,
    registrants: [
      {
        id: registrantId,
        registrationId,
        registrantTypeId,
        firstName: 'Old',
        lastName: 'Name',
        answers: answersFor(registrantId),
      },
      {
        id: otherRegistrantId,
        registrationId,
        registrantTypeId,
        firstName: 'Second',
        lastName: 'Person',
        answers: answersFor(otherRegistrantId),
      },
    ],
    pastPayments: [],
    expenses: [],
    promotions: [],
  });

  let $rootScope, $compile, $controller, $httpBackend, $location, $timeout;
  let $templateCache, $routeParams, $route, $document;
  let scope, element, puts;

  const page1Path = `/register/${conferenceId}/page/${page1Id}`;
  const page2Path = `/register/${conferenceId}/page/${page2Id}`;

  beforeEach(angular.mock.module('confRegistrationWebApp'));

  // A stand-in router, so moving to another page only changes the address.
  // The real router would load the next page and run the sign-in check, which
  // these tests are not about. Leaving through a link is tested by sending the
  // router's own "route change starting" event.
  beforeEach(
    angular.mock.module(($provide) => {
      $provide.value('$route', {
        current: undefined,
        routes: {},
        reload: () => {},
        updateParams: () => {},
      });
    }),
  );

  beforeEach(inject((
    _$rootScope_,
    _$compile_,
    _$controller_,
    _$httpBackend_,
    _$location_,
    _$timeout_,
    _$templateCache_,
    _$routeParams_,
    _$route_,
    _$document_,
  ) => {
    $document = _$document_;
    $rootScope = _$rootScope_;
    $compile = _$compile_;
    $controller = _$controller_;
    $httpBackend = _$httpBackend_;
    $location = _$location_;
    $timeout = _$timeout_;
    $templateCache = _$templateCache_;
    $routeParams = _$routeParams_;
    $route = _$route_;
  }));

  // Record every answer save, with the page the registrant was on when it was sent.
  beforeEach(() => {
    puts = [];
    // The shared test setup already answers these requests; use ours instead.
    $httpBackend.matchLatestDefinitionEnabled(true);
    // The app puts the API address in front of the URL, so match the end.
    $httpBackend.whenPUT(/answers\/[^/?]+$/).respond((method, url, data) => {
      puts.push({
        id: url.replace(/^.*answers\//, ''),
        value: JSON.parse(data).value,
        path: $location.path(),
      });
      return [200, {}];
    });
    // Leaving the page loads the next route; these tests only look at what
    // was saved and where the page went, so any other request just succeeds.
    $httpBackend.whenGET(/.*/).respond(200, {});
    $httpBackend.whenPOST(/.*/).respond(200, {});
  });

  afterEach(() => {
    if (element) {
      element.remove();
    }
    if (scope) {
      scope.$destroy();
    }
  });

  const flushHttp = () => {
    try {
      $httpBackend.flush();
    } catch (e) {
      if (!/No pending request to flush/.test(e.message)) {
        throw e;
      }
    }
  };

  const renderPage = (registerMode = 'register', changeFixture = () => {}) => {
    $rootScope.registerMode = registerMode;
    $location.path(`/${registerMode}/${conferenceId}/page/${page1Id}`);
    angular.extend($routeParams, {
      conferenceId,
      pageId: page1Id,
      reg: registrantId,
    });
    $route.current = {
      controller: 'RegistrationCtrl',
      params: $routeParams,
      pathParams: $routeParams,
    };
    const conference = buildConference();
    const currentRegistration = buildRegistration();
    changeFixture(conference, currentRegistration);

    scope = $rootScope.$new();
    $controller('RegistrationCtrl', {
      $scope: scope,
      conference,
      currentRegistration,
    });
    // The page template has more than one top-level element, so wrap it.
    element = $compile(
      `<div>${$templateCache.get(registrationTemplate)}</div>`,
    )(scope);
    // Attach to the document so clicking a submit button submits its form,
    // the way it does in a browser.
    angular.element($document[0].body).append(element);
    scope.$digest();
    flushHttp();
  };

  const field = (selector) => {
    const found = element[0].querySelector(selector);
    if (!found) {
      throw new Error(`The page has no element matching ${selector}`);
    }
    return found;
  };

  const blockElement = (key) => {
    const label = field(`#block-label-${blockIds[key]}`);
    return label.closest('.form-group');
  };

  // Type like a person: change the box's text and fire the input event.
  const typeInto = (input, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const pageForm = () => field('form');
  const continueButton = () =>
    pageForm().querySelector('button[type="submit"]');
  const goBackButton = () => {
    const button = Array.from(pageForm().querySelectorAll('button')).find(
      (b) => b.textContent.trim() === 'Go Back',
    );
    if (!button) {
      throw new Error('The page has no Go Back button');
    }
    return button;
  };
  const reviewRegistrationButton = () => {
    const button = Array.from(element[0].querySelectorAll('button')).find(
      (b) => b.textContent.trim() === 'Review Registration',
    );
    if (!button) {
      throw new Error('The page has no Review Registration button');
    }
    return button;
  };

  // What the router announces when a registrant follows a sidebar link to
  // another registrant's page.
  const startRouteChange = () => {
    $rootScope.$broadcast('$routeChangeStart', {
      params: { conferenceId, pageId: page1Id, reg: otherRegistrantId },
    });
  };

  const savesFor = (key) => puts.filter((p) => p.id === answerIds[key]);

  const answerValue = (key) =>
    scope.currentRegistration.registrants[0].answers.find(
      (a) => a.blockId === blockIds[key],
    ).value;

  // The choice's own label, without its description or price
  const choiceLabel = (input) =>
    input.parentElement.querySelector('strong').textContent.trim();

  const pickRadio = (key, text) => {
    const choice = Array.from(
      blockElement(key).querySelectorAll('input[type="radio"]'),
    ).find((input) => choiceLabel(input) === text);
    if (!choice) {
      throw new Error(`The ${key} question has no choice ${text}`);
    }
    choice.click();
  };

  const expectSavedBeforeLeaving = (key, expectedValue) => {
    const saves = savesFor(key);

    expect(saves.length).toBeGreaterThan(0);
    expect(saves[0] && saves[0].value).toEqual(expectedValue);
    // Sent while the registrant was still on page one
    expect(saves[0] && saves[0].path).toBe(page1Path);
  };

  describe('Continue', () => {
    beforeEach(() => renderPage());

    it('saves a text area answer typed just before Continue (criterion 1)', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'new text');
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'new text');
      // Only what changed is sent
      expect(savesFor('name').length).toBe(0);
      expect(savesFor('radio').length).toBe(0);
      expect(savesFor('ethnicity').length).toBe(0);
      expect(savesFor('address').length).toBe(0);
      expect($location.path()).toBe(page2Path);
    });

    it('saves a single-line answer when Enter submits the page (criterion 2)', () => {
      typeInto(field(`#block-input-${blockIds.name}`), 'New');
      // Pressing Enter in a single-line box submits the form through its
      // default (first submit) button, the same as clicking it.
      const defaultButton = pageForm().querySelector('[type="submit"]');
      defaultButton.click();
      flushHttp();

      expectSavedBeforeLeaving('name', { firstName: 'New', lastName: 'Name' });

      expect($location.path()).toBe(page2Path);
    });

    it('runs Continue from the form submit, so a submit without a click also saves (in scope item 1)', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'submitted text');
      pageForm().requestSubmit();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'submitted text');

      expect($location.path()).toBe(page2Path);
    });

    it('saves a radio choice picked just before Continue (criterion 6)', () => {
      pickRadio('radio', 'Blue');
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('radio', 'Blue');

      expect($location.path()).toBe(page2Path);
    });

    it('saves a radio "Other" answer typed just before Continue (criterion 6)', () => {
      typeInto(
        blockElement('radio').querySelector('input[type="text"]'),
        'Green',
      );
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('radio', 'Green');

      expect($location.path()).toBe(page2Path);
    });

    it('saves an ethnicity choice picked just before Continue (criterion 7)', () => {
      // An ethnicity choice saves the text it shows
      const firstChoice = blockElement('ethnicity').querySelector(
        'input[type="radio"]',
      );
      const choiceText = choiceLabel(firstChoice);
      pickRadio('ethnicity', choiceText);
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('ethnicity', choiceText);

      expect($location.path()).toBe(page2Path);
    });

    it('saves an address line typed just before Continue (criterion 8)', () => {
      typeInto(field(`#block-input-${blockIds.address}`), '2 New Street');
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('address', {
        address1: '2 New Street',
        address2: '',
        city: 'Orlando',
        state: 'FL',
        zip: '32832',
        country: 'US',
      });

      expect($location.path()).toBe(page2Path);
    });

    it('saves each change once, even after the waits would have ended (criterion 9)', () => {
      let pageMoves = 0;
      const stopCounting = $rootScope.$on('$locationChangeStart', () => {
        pageMoves += 1;
      });
      typeInto(field(`#block-input-${blockIds.textarea}`), 'once');
      pickRadio('radio', 'Blue');
      continueButton().click();
      flushHttp();
      // Let every wait timer run out, then send anything they queued
      $timeout.flush();
      flushHttp();

      expect(savesFor('textarea').length).toBe(1);
      expect(savesFor('radio').length).toBe(1);
      stopCounting();

      expect(pageMoves).toBe(1);
      expect($location.path()).toBe(page2Path);
    });

    // A browser does not submit on Enter when the submit button is disabled,
    // and a test cannot press a real Enter key, so this covers the click.
    it('does not save or move on when Continue is disabled (criterion 10)', () => {
      element.remove();
      scope.$destroy();
      renderPage('register', (conference, registration) => {
        conference.registrationPages[0].blocks[0].required = true;
        registration.registrants[0].answers[0].value = '';
      });

      expect(continueButton().disabled).toBe(true);

      continueButton().click();
      flushHttp();

      expect(puts.length).toBe(0);
      expect($location.path()).toBe(page1Path);
    });
  });

  // Controls: these pass today. They show the page saves an answer whose
  // wait has already ended, so a failing test above means the waiting answer
  // was missed, not that the test cannot see saves.
  describe('control: an answer whose wait has already ended', () => {
    beforeEach(() => renderPage());

    const typeAndWait = () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'settled text');
      $timeout.flush();
    };

    it('is saved on Continue', () => {
      typeAndWait();
      continueButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'settled text');

      expect($location.path()).toBe(page2Path);
    });

    it('is saved on Go Back', () => {
      typeAndWait();
      goBackButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'settled text');
    });

    it('is saved on Review Registration', () => {
      typeAndWait();
      reviewRegistrationButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'settled text');
    });

    it('is saved on a route change', () => {
      typeAndWait();
      startRouteChange();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'settled text');
    });
  });

  describe('Go Back', () => {
    beforeEach(() => renderPage());

    it('saves an answer typed just before Go Back (criterion 3)', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'back text');
      goBackButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'back text');

      expect($location.path()).not.toBe(page1Path);
    });

    it('saves a radio choice picked just before Go Back (criterion 3)', () => {
      pickRadio('radio', 'Blue');
      goBackButton().click();
      flushHttp();

      expectSavedBeforeLeaving('radio', 'Blue');
    });
  });

  describe('Review Registration', () => {
    beforeEach(() => renderPage());

    it('saves an answer typed just before Review Registration (criterion 4)', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'review text');
      reviewRegistrationButton().click();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'review text');

      expect($location.path()).toBe(`/reviewRegistration/${conferenceId}`);
    });

    it('saves a radio choice picked just before Review Registration (criterion 4)', () => {
      pickRadio('radio', 'Blue');
      reviewRegistrationButton().click();
      flushHttp();

      expectSavedBeforeLeaving('radio', 'Blue');

      expect($location.path()).toBe(`/reviewRegistration/${conferenceId}`);
    });
  });

  describe('Leaving through a route change, like a sidebar registrant link', () => {
    beforeEach(() => renderPage());

    it('saves an answer typed just before the route changes (criterion 5)', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'sidebar text');
      // The sidebar links are plain links; following one starts a route change.
      startRouteChange();
      flushHttp();

      expectSavedBeforeLeaving('textarea', 'sidebar text');
    });

    it('saves a radio choice picked just before the route changes (criterion 5)', () => {
      pickRadio('radio', 'Blue');
      startRouteChange();
      flushHttp();

      expectSavedBeforeLeaving('radio', 'Blue');
    });
  });

  describe('preview mode (criterion 11)', () => {
    beforeEach(() => renderPage('preview'));

    it('sends no answer saves on Continue', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'preview text');
      continueButton().click();
      flushHttp();
      $timeout.flush();
      flushHttp();

      expect(puts.length).toBe(0);
    });

    it('sends no answer saves on Go Back', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'preview text');
      goBackButton().click();
      flushHttp();
      $timeout.flush();
      flushHttp();

      expect(puts.length).toBe(0);
    });

    it('sends no answer saves on Review Registration', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'preview text');
      reviewRegistrationButton().click();
      flushHttp();
      $timeout.flush();
      flushHttp();

      expect(puts.length).toBe(0);
    });
  });

  describe('while the registrant is still typing (criterion 12)', () => {
    beforeEach(() => renderPage());

    const expectWaitsThenPasses = (key, startValue, endValue) => {
      expect(answerValue(key)).toEqual(startValue);

      $timeout.flush();

      expect(answerValue(key)).toEqual(endValue);
    };

    it('a text area still waits before passing the value along', () => {
      typeInto(field(`#block-input-${blockIds.textarea}`), 'still typing');

      expectWaitsThenPasses('textarea', 'old text', 'still typing');
    });

    it('a name question still waits before passing the value along', () => {
      typeInto(field(`#block-input-${blockIds.name}`), 'Typing');

      expectWaitsThenPasses(
        'name',
        { firstName: 'Old', lastName: 'Name' },
        { firstName: 'Typing', lastName: 'Name' },
      );
    });

    it('an address question still waits before passing the value along', () => {
      typeInto(field(`#block-input-${blockIds.address}`), '3 Typing Street');

      expect(answerValue('address').address1).toBe('1 Old Street');

      $timeout.flush();

      expect(answerValue('address').address1).toBe('3 Typing Street');
    });

    it('a radio question still waits before passing the choice along', () => {
      pickRadio('radio', 'Blue');

      expectWaitsThenPasses('radio', 'Red', 'Blue');
    });

    it('a radio "Other" answer still waits before passing the value along', () => {
      typeInto(
        blockElement('radio').querySelector('input[type="text"]'),
        'Purple',
      );

      expectWaitsThenPasses('radio', 'Red', 'Purple');
    });

    it('an ethnicity question still waits before passing the choice along', () => {
      const firstChoice = blockElement('ethnicity').querySelector(
        'input[type="radio"]',
      );
      const choiceText = choiceLabel(firstChoice);
      pickRadio('ethnicity', choiceText);

      expectWaitsThenPasses('ethnicity', '', choiceText);
    });
  });
});
