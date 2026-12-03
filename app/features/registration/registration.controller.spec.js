import angular from 'angular';
import 'angular-mocks';
import {
  familyLifeMinistryId,
  aiaMinistryId,
} from 'scripts/constants/ministryIds';
import { familyLifeGtmTagId, aiaGtmTagId } from 'scripts/constants/gtmTagIds';
import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';
import registrationTemplate from './registration.html';

describe('Controller: registration', () => {
  let scope,
    $rootScope,
    $httpBackend,
    $location,
    $document,
    modalMessage,
    testData,
    initializeController;

  beforeEach(angular.mock.module('confRegistrationWebApp'));

  beforeEach(
    angular.mock.inject(
      (
        _$rootScope_,
        $controller,
        $routeParams,
        _$httpBackend_,
        _$location_,
        _$document_,
        _modalMessage_,
        _testData_,
      ) => {
        $rootScope = _$rootScope_;
        modalMessage = _modalMessage_;
        testData = _testData_;
        $httpBackend = _$httpBackend_;
        $location = _$location_;
        $document = _$document_;
        scope = $rootScope.$new();
        angular.extend($routeParams, {
          reg: testData.registration.registrants[0].id,
          pageId: testData.conference.registrationPages[0].id,
        });
        $rootScope.registerMode = 'register';

        initializeController = (conference) => {
          $controller('RegistrationCtrl', {
            $scope: scope,
            conference,
            currentRegistration: testData.registration,
          });
        };

        initializeController(testData.conference);
      },
    ),
  );

  describe('closed/full/open', () => {
    it('should initialize as open when registration is open and are no registration limits', () => {
      initializeController({
        ...testData.conference,
        registrationOpen: true,
        useTotalCapacity: false,
      });

      expect(scope.closed).toBe(false);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(true);
    });

    it('should initialize as open when registration is open and there is available capacity', () => {
      initializeController({
        ...testData.conference,
        registrationOpen: true,
        useTotalCapacity: true,
        availableCapacity: 10,
      });

      expect(scope.closed).toBe(false);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(true);
    });

    it('should initialize as closed when registration is closed', () => {
      initializeController({
        ...testData.conference,
        registrationOpen: false,
        useTotalCapacity: false,
      });

      expect(scope.closed).toBe(true);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(false);
    });

    it('should initialize as closed when registration is manually closed', () => {
      initializeController({
        ...testData.conference,
        registrationOpen: true,
        manuallyClosed: true,
        useTotalCapacity: false,
      });

      expect(scope.closed).toBe(true);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(false);
    });

    it('should initialize as full when there is no available capacity and no primary exempt type', inject((
      $routeParams,
    ) => {
      const nonExemptTypeId = testData.conference.registrantTypes[0].id;
      $routeParams.regType = nonExemptTypeId;
      initializeController({
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 0,
      });

      expect(scope.closed).toBe(false);
      expect(scope.full).toBe(true);
      expect(scope.open).toBe(false);
    }));

    it('should not be full when regType parameter is an exempt type', inject((
      $routeParams,
    ) => {
      const exemptTypeId = testData.conference.registrantTypes[2].id;
      $routeParams.regType = exemptTypeId;

      initializeController({
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 0,
      });

      expect(scope.closed).toBe(false);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(true);
    }));

    it('should not be full when user already has registrants in their registration group', inject(() => {
      initializeController({
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 0,
      });

      expect(scope.closed).toBe(false);
      expect(scope.full).toBe(false);
      expect(scope.open).toBe(true);
    }));
  });

  describe('almostFull', () => {
    it('should initialize as true when >= 80% full but not 100% full', () => {
      initializeController({
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 15,
        totalCapacity: 100,
      });

      expect(scope.almostFull).toBe(true);
    });

    it('should initialize as false when < 80% full', () => {
      initializeController({
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 25,
        totalCapacity: 100,
      });

      expect(scope.almostFull).toBe(false);
    });

    it('should initialize as false when 100% full or greater', () => {
      let conference = {
        ...testData.conference,
        useTotalCapacity: true,
        availableCapacity: 0,
        totalCapacity: 100,
      };
      initializeController(conference);

      expect(scope.almostFull).toBe(false);

      conference = {
        ...conference,
        availableCapacity: -5,
      };
      initializeController(conference);

      expect(scope.almostFull).toBe(false);
    });
  });

  describe('isFamilyLifeEvent', () => {
    beforeEach(() => {
      $document[0].querySelectorAll('#fl-gtm').forEach((el) => el.remove());
      $document[0].querySelectorAll('noscript').forEach((el) => el.remove());
    });

    afterEach(() => {
      $document[0].querySelectorAll('#fl-gtm').forEach((el) => el.remove());
      $document[0].querySelectorAll('noscript').forEach((el) => el.remove());
    });

    it('should render GTM script when event is Family Life', () => {
      initializeController({
        ...testData.conference,
        ministry: familyLifeMinistryId,
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScript).not.toBeUndefined();
      expect(gtmNoScript).not.toBeUndefined();
    });

    it('should not render GTM script when event is not Family Life', () => {
      initializeController({
        ...testData.conference,
        ministry: 'some-other-ministry',
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScript).toBeUndefined();
      expect(gtmNoScript).toBeUndefined();
    });

    it('should not render duplicate GTM script if already rendered', () => {
      const conference = {
        ...testData.conference,
        ministry: familyLifeMinistryId,
      };
      initializeController(conference);
      initializeController(conference);

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScripts = scripts.filter((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScripts = noScripts.filter((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScripts.length).toEqual(1);
      expect(gtmNoScripts.length).toEqual(1);
    });

    it('should remove GTM script when navigating away from registration', () => {
      initializeController({
        ...testData.conference,
        ministry: familyLifeMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/eventDashboard',
        params: {},
      });

      const gtmScript = $document[0].querySelectorAll('#fl-gtm');
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScript.length).toEqual(0);
      expect(gtmNoScript).toBeUndefined();
    });

    it('should not remove GTM script when navigating within registration', () => {
      initializeController({
        ...testData.conference,
        ministry: familyLifeMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/register/:conferenceId/page/:pageId?',
        params: {},
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScript).not.toBeUndefined();
    });

    it('should not remove GTM script when navigating to review registration', () => {
      initializeController({
        ...testData.conference,
        ministry: familyLifeMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/reviewRegistration/:conferenceId',
        params: {},
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) =>
        s.innerHTML.includes(familyLifeGtmTagId),
      );

      expect(gtmScript).not.toBeUndefined();
    });

    it('should not render GTM script when GTM tag ID is invalid', () => {
      initializeController({
        ...testData.conference,
        ministry: familyLifeMinistryId,
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) =>
        s.innerHTML.includes('GTM-INVALID'),
      );
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes('GTM-INVALID'),
      );

      expect(gtmScript).toBeUndefined();
      expect(gtmNoScript).toBeUndefined();
    });
  });

  describe('isAthletesInActionEvent', () => {
    beforeEach(() => {
      $document[0].querySelectorAll('#aia-gtm').forEach((el) => el.remove());
      $document[0].querySelectorAll('noscript').forEach((el) => el.remove());
    });

    afterEach(() => {
      $document[0].querySelectorAll('#aia-gtm').forEach((el) => el.remove());
      $document[0].querySelectorAll('noscript').forEach((el) => el.remove());
    });

    it('should render GTM script when event is Athletes In Action', () => {
      initializeController({
        ...testData.conference,
        ministry: aiaMinistryId,
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) => s.innerHTML.includes(aiaGtmTagId));
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(aiaGtmTagId),
      );

      expect(gtmScript).not.toBeUndefined();
      expect(gtmNoScript).not.toBeUndefined();
    });

    it('should not render GTM script when event is not Athletes In Action', () => {
      initializeController({
        ...testData.conference,
        ministry: 'some-other-ministry',
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) => s.innerHTML.includes(aiaGtmTagId));
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(aiaGtmTagId),
      );

      expect(gtmScript).toBeUndefined();
      expect(gtmNoScript).toBeUndefined();
    });

    it('should not render duplicate GTM script if already rendered', () => {
      const conference = {
        ...testData.conference,
        ministry: aiaMinistryId,
      };
      initializeController(conference);
      initializeController(conference);

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScripts = scripts.filter((s) =>
        s.innerHTML.includes(aiaGtmTagId),
      );
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScripts = noScripts.filter((s) =>
        s.innerHTML.includes(aiaGtmTagId),
      );

      expect(gtmScripts.length).toEqual(1);
      expect(gtmNoScripts.length).toEqual(1);
    });

    it('should remove GTM script when navigating away from registration', () => {
      initializeController({
        ...testData.conference,
        ministry: aiaMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/eventDashboard',
        params: {},
      });

      const gtmScript = $document[0].querySelectorAll('#aia-gtm');
      const noScripts = Array.from($document[0].querySelectorAll('noscript'));
      const gtmNoScript = noScripts.find((s) =>
        s.innerHTML.includes(aiaGtmTagId),
      );

      expect(gtmScript.length).toEqual(0);
      expect(gtmNoScript).toBeUndefined();
    });

    it('should not remove GTM script when navigating within registration', () => {
      initializeController({
        ...testData.conference,
        ministry: aiaMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/register/:conferenceId/page/:pageId?',
        params: {},
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) => s.innerHTML.includes(aiaGtmTagId));

      expect(gtmScript).not.toBeUndefined();
    });

    it('should not remove GTM script when navigating to review registration', () => {
      initializeController({
        ...testData.conference,
        ministry: aiaMinistryId,
      });

      $rootScope.$broadcast('$routeChangeStart', {
        originalPath: '/reviewRegistration/:conferenceId',
        params: {},
      });

      const scripts = Array.from($document[0].querySelectorAll('script'));
      const gtmScript = scripts.find((s) => s.innerHTML.includes(aiaGtmTagId));

      expect(gtmScript).not.toBeUndefined();
    });
  });

  describe('view_item analytics', () => {
    let analytics;

    beforeEach(inject((_analytics_) => {
      analytics = _analytics_;
      spyOn(analytics, 'trackViewItem');
    }));

    it('should track view_item on the welcome page', inject(($routeParams) => {
      delete $routeParams.pageId;
      initializeController(testData.conference);

      expect(analytics.trackViewItem).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: testData.conference.id }),
      );
    }));

    it('should not track view_item on a form page', () => {
      initializeController(testData.conference);

      expect(analytics.trackViewItem).not.toHaveBeenCalled();
    });

    it('should not track view_item in preview mode', inject(($routeParams) => {
      delete $routeParams.pageId;
      $rootScope.registerMode = 'preview';
      initializeController(testData.conference);

      expect(analytics.trackViewItem).not.toHaveBeenCalled();
    }));
  });

  it('should have validPages based on current registrant', () => {
    let validPages = scope.validPages;

    expect(validPages.length).toEqual(3);
  });

  it('should getFirstValidPage', () => {
    let currentRegistrant = scope.currentRegistrant;

    expect(currentRegistrant).toEqual(testData.registration.registrants[0].id);
    let validFirstPage = scope.getValidFirstPage(currentRegistrant);

    expect(validFirstPage).toEqual(scope.conference.registrationPages[0]);
  });

  it('should run checkValidPages and update validPages', () => {
    scope.conference.registrationPages = [
      {
        id: '5c69bfcc-9e35-4bd8-8358-fe50fd86052d',
        conferenceId: 'c63b8abf-52ff-4cc4-afbc-5923b01f1ab0',
        title: 'Some number questions',
        position: 0,
        blocks: [
          {
            id: 'e088fefc-eb9c-4904-b849-017facc9e063',
            pageId: '5c69bfcc-9e35-4bd8-8358-fe50fd86052d',
            title: 'Number',
            exportFieldTitle: null,
            type: 'numberQuestion',
            required: true,
            position: 0,
            content: null,
            profileType: null,
            registrantTypes: [],
            rules: [],
          },
        ],
      },
      {
        id: '5c69bfcc-9e35-4bd8-8358-fe50fd86052d',
        conferenceId: 'c63b8abf-52ff-4cc4-afbc-5923b01f1ab0',
        title: 'Some more number questions',
        position: 0,
        blocks: [
          {
            id: 'e088fefc-eb9c-4904-b849-017facc9e063',
            pageId: '5c69bfcc-9e35-4bd8-8358-fe50fd86052d',
            title: 'Other number question',
            exportFieldTitle: null,
            type: 'numberQuestion',
            required: false,
            position: 0,
            content: null,
            profileType: null,
            registrantTypes: ['47de2c40-19dc-45b3-9663-5c005bd6464b'],
            rules: [],
          },
        ],
      },
    ];

    expect(scope.validPages.length).toEqual(3);
    scope.currentRegistrant = testData.registration.registrants[1].id;
    scope.checkValidPages();

    expect(scope.currentRegistrant).toEqual(
      scope.currentRegistration.registrants[1].id,
    );

    expect(scope.validPages.length).toEqual(1);
  });

  it('should run nextPage', () => {
    const currentPage = scope.page;

    expect(currentPage).toEqual(scope.conference.registrationPages[0]);

    const checkValidPagesSpy = spyOn(scope, 'checkValidPages');

    const nextPage = scope.nextPage();

    expect(checkValidPagesSpy).toHaveBeenCalledWith();

    expect(scope.validPages.length).toEqual(3);

    expect(nextPage).toEqual(scope.conference.registrationPages[1]);
  });

  describe('when saveAnswers fails', () => {
    beforeEach(() => {
      $httpBackend.expectPUT(/answers\/.+/).respond(500, {
        parameterViolations: [
          {
            message: 'Failed validation',
          },
        ],
      });
      spyOn($location, 'path');
      scope.currentRegistration.registrants[0].answers[0].value = 'Changed';
    });

    it('previousPage does not change the URL', () => {
      scope.previousPage();
      $httpBackend.flush();

      expect($location.path).not.toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    });

    it('goToNext does not change the URL', () => {
      scope.goToNext();
      $httpBackend.flush();

      expect($location.path).not.toHaveBeenCalledWith(
        `/register/${scope.conference.id}/page/${scope.conference.registrationPages[1].id}`,
      );
    });

    it('reviewRegistration does not change the URL', () => {
      scope.reviewRegistration();
      $httpBackend.flush();

      expect($location.path).not.toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    });

    it('saveAllAnswers shows an error modal', () => {
      spyOn(modalMessage, 'error');

      scope.reviewRegistration();
      $httpBackend.flush();

      expect(modalMessage.error).toHaveBeenCalledWith('Failed validation');
    });
  });

  describe('when saveAnswers succeeds', () => {
    beforeEach(() => {
      $httpBackend.expectPUT(/answers\/.+/).respond(200, {});
      spyOn($location, 'path');
      scope.currentRegistration.registrants[0].answers[0].value = 'Changed';
    });

    it('previousPage changes the URL', () => {
      scope.previousPage();
      $httpBackend.flush();

      expect($location.path).toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    });

    it('goToNext changes the URL', () => {
      scope.goToNext();
      $httpBackend.flush();

      expect($location.path).toHaveBeenCalledWith(
        `/register/${scope.conference.id}/page/${scope.conference.registrationPages[1].id}`,
      );
    });

    it('reviewRegistration changes the URL', () => {
      scope.reviewRegistration();
      $httpBackend.flush();

      expect($location.path).toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    });
  });

  // Question boxes wait a moment before they pass a typed value to the answer.
  // Every way off the page must ask them to pass it now, before it saves.
  describe('handing over waiting answers before leaving the page', () => {
    let handOver;

    beforeEach(() => {
      // Let the test router settle first; it starts route changes of its own
      $rootScope.$digest();
      $rootScope.$digest();
      // Record page moves without starting a real route change
      spyOn($location, 'path').and.returnValue($location);
      // Stands in for a question box with a value still in its wait
      handOver = jasmine.createSpy('handOver').and.callFake(() => {
        scope.currentRegistration.registrants[0].answers[0].value =
          'Handed over';
      });
      scope.$new().$on(commitPendingAnswersEvent, handOver);
    });

    const expectHandedOverValueSaved = () => {
      $httpBackend
        .expectPUT(
          /answers\/.+/,
          (data) => JSON.parse(data).value === 'Handed over',
        )
        .respond(200, {});
    };

    it('goToNext saves the handed-over value', () => {
      expectHandedOverValueSaved();
      scope.$apply(() => scope.goToNext());
      $httpBackend.flush();

      expect(handOver).toHaveBeenCalledWith(
        jasmine.objectContaining({ name: commitPendingAnswersEvent }),
      );

      expect($location.path).toHaveBeenCalledWith(
        `/register/${scope.conference.id}/page/${scope.conference.registrationPages[1].id}`,
      );
    });

    it('previousPage saves the handed-over value', () => {
      expectHandedOverValueSaved();
      scope.$apply(() => scope.previousPage());
      $httpBackend.flush();

      expect(handOver).toHaveBeenCalledWith(
        jasmine.objectContaining({ name: commitPendingAnswersEvent }),
      );
    });

    it('reviewRegistration saves the handed-over value', () => {
      expectHandedOverValueSaved();
      scope.$apply(() => scope.reviewRegistration());
      $httpBackend.flush();

      expect(handOver).toHaveBeenCalledWith(
        jasmine.objectContaining({ name: commitPendingAnswersEvent }),
      );

      expect($location.path).toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    });

    it('a route change saves the handed-over value', () => {
      expectHandedOverValueSaved();
      $rootScope.$broadcast('$routeChangeStart', {
        params: { conferenceId: scope.conference.id },
      });
      $httpBackend.flush();

      expect(handOver).toHaveBeenCalledWith(
        jasmine.objectContaining({ name: commitPendingAnswersEvent }),
      );
    });

    it('reviewRegistration with no current registrant goes to review without saving', inject((
      $http,
    ) => {
      spyOn($http, 'put').and.callThrough();
      scope.currentRegistrant = undefined;

      expect(() =>
        scope.$apply(() => scope.reviewRegistration()),
      ).not.toThrow();

      expect($http.put).not.toHaveBeenCalled();
      expect($location.path).toHaveBeenCalledWith(
        `/reviewRegistration/${scope.conference.id}`,
      );
    }));
  });

  describe('canGoToNext', () => {
    it('follows pageIsValid when not saving', () => {
      scope.savingAnswers = false;
      spyOn(scope, 'pageIsValid').and.returnValues(true, false);

      expect(scope.canGoToNext('page-1')).toBe(true);
      expect(scope.canGoToNext('page-1')).toBe(false);
      expect(scope.pageIsValid).toHaveBeenCalledWith('page-1');
    });

    it('is false while answers are saving, even on a valid page', () => {
      scope.savingAnswers = true;
      spyOn(scope, 'pageIsValid').and.returnValue(true);

      expect(scope.canGoToNext('page-1')).toBe(false);
    });
  });

  describe('the 15 second auto-save', () => {
    it('does not cut a question box wait short', inject(($controller) => {
      // Catch the auto-save so the test runs it directly. A route change
      // cancels the real timer, so the router can't hide a problem here.
      let autoSave;
      const fakeInterval = (save) => {
        autoSave = save;
        return {};
      };
      fakeInterval.cancel = angular.noop;
      const autoSaveScope = $rootScope.$new();
      $controller('RegistrationCtrl', {
        $scope: autoSaveScope,
        $interval: fakeInterval,
        conference: testData.conference,
        currentRegistration: testData.registration,
      });
      const handOver = jasmine.createSpy('handOver');
      autoSaveScope.$new().$on(commitPendingAnswersEvent, handOver);

      autoSave();

      // The save started, and no waiting answer was asked for
      expect(autoSaveScope.savingAnswers).toBe(true);
      expect(handOver).not.toHaveBeenCalled();
    }));
  });

  // An answer the question box holds back because it is not valid, like a
  // bad email, must be handled the same whether the registrant leaves the
  // page before or after the typing wait ends.
  describe('an invalid answer still in its typing wait', () => {
    const emailBlockId = 'e088fefc-eb9c-4904-b849-017facc9e063';
    const emailAnswerId = '8c6be491-f956-4fd3-95ad-9b381b106278';
    let element, pageScope, $http, $timeout;

    beforeEach(inject((
      $compile,
      $controller,
      $templateCache,
      $route,
      $routeParams,
      _$http_,
      _$timeout_,
    ) => {
      $http = _$http_;
      $timeout = _$timeout_;
      // Let the test router settle first, then point it back at page one.
      // Otherwise its own route change clears the registrant from the params.
      $rootScope.$digest();
      $rootScope.$digest();
      angular.extend($routeParams, {
        reg: testData.registration.registrants[0].id,
        pageId: testData.conference.registrationPages[0].id,
      });
      const conference = _.cloneDeep(testData.conference);
      // Show the email question to every registrant type
      conference.registrationPages[0].blocks[0].registrantTypes = [];
      pageScope = $rootScope.$new();
      $controller('RegistrationCtrl', {
        $scope: pageScope,
        conference,
        currentRegistration: _.cloneDeep(testData.registration),
      });
      $route.current = { controller: 'RegistrationCtrl' };
      element = $compile(
        `<div>${$templateCache.get(registrationTemplate)}</div>`,
      )(pageScope);
      angular.element($document[0].body).append(element);
      $rootScope.$digest();
      $rootScope.$digest();
      spyOn($location, 'path').and.returnValue($location);
      spyOn($http, 'put').and.callThrough();
    }));

    afterEach(() => {
      element.remove();
    });

    // Types into the email box, optionally lets the wait end, clicks Go Back,
    // and returns the answer's value and the values sent for it
    const leaveAfterTyping = (text, waitEnds) => {
      const input = element[0].querySelector(`#block-input-${emailBlockId}`);
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      if (waitEnds) {
        $timeout.flush();
      }
      Array.from(element[0].querySelectorAll('button'))
        .find((b) => b.textContent.trim() === 'Go Back')
        .click();
      return {
        value: _.find(pageScope.currentRegistration.registrants[0].answers, {
          id: emailAnswerId,
        }).value,
        sent: $http.put.calls
          .allArgs()
          .filter(([url]) => url === `answers/${emailAnswerId}`)
          .map(([, answer]) => answer.value),
      };
    };

    it('a bad email typed just before leaving is not sent', () => {
      expect(leaveAfterTyping('not-an-email', false)).toEqual({
        value: undefined,
        sent: [],
      });
    });

    it('a bad email whose wait has ended is not sent either (today)', () => {
      expect(leaveAfterTyping('not-an-email', true)).toEqual({
        value: undefined,
        sent: [],
      });
    });

    it('control: a good email typed just before leaving is sent', () => {
      expect(leaveAfterTyping('new@cru.org', false)).toEqual({
        value: 'new@cru.org',
        sent: ['new@cru.org'],
      });
    });
  });
});
