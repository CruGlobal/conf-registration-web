import angular from 'angular';
import 'angular-mocks';
import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';

describe('Controller: editRegistrationModalCtrl', () => {
  let scope,
    $rootScope,
    $compile,
    $httpBackend,
    $http,
    $q,
    modalMessage,
    uibModalInstance,
    testData,
    registrationId,
    answer;

  beforeEach(angular.mock.module('confRegistrationWebApp'));

  beforeEach(
    angular.mock.inject(
      (
        _$rootScope_,
        $controller,
        _$compile_,
        _$httpBackend_,
        _$http_,
        _$q_,
        _modalMessage_,
        _testData_,
      ) => {
        $rootScope = _$rootScope_;
        $compile = _$compile_;
        $httpBackend = _$httpBackend_;
        $http = _$http_;
        $q = _$q_;
        modalMessage = _modalMessage_;
        testData = _testData_;

        // Let the test router settle first; it starts route changes of its own
        $rootScope.$digest();
        $rootScope.$digest();

        uibModalInstance = jasmine.createSpyObj('$uibModalInstance', [
          'close',
          'dismiss',
        ]);
        const registrant = testData.registration.registrants[0];
        registrationId = registrant.registrationId;

        scope = $rootScope.$new();
        $controller('editRegistrationModalCtrl', {
          $scope: scope,
          $uibModalInstance: uibModalInstance,
          conference: testData.conference,
          registrantId: registrant.id,
          registration: testData.registration,
        });

        // A plain text answer the tests type into
        answer = scope.adminEditRegistrant.answers[2];
      },
    ),
  );

  // After saving, the popup reloads the registration and closes with it
  const expectReloadAndClose = () => {
    $httpBackend
      .expectGET(`registrations/${registrationId}`)
      .respond(200, { id: registrationId });
  };
  const expectClosedWithReload = () => {
    expect(uibModalInstance.close).toHaveBeenCalledWith(
      jasmine.objectContaining({ id: registrationId }),
    );
  };

  // Answer the save, then the reload that follows it
  const flushSaveAndReload = () => {
    $httpBackend.flush(1);
    $httpBackend.flush(1);
  };

  afterEach(() => {
    $httpBackend.verifyNoOutstandingExpectation();
    $httpBackend.verifyNoOutstandingRequest();
  });

  // Stands in for the popup's form: a question box that waits 1 second
  // after typing before it hands the value to the answer.
  const compileForm = (inner) => {
    const element = $compile(
      `<form name="editRegistrationForm">${inner}</form>`,
    )(scope);
    scope.$digest();
    return element;
  };
  const debouncedInput =
    '<input name="q" ng-model="adminEditRegistrant.answers[2].value" ng-model-options="{ debounce: 1000 }">';

  const type = (element, value) => {
    const input = angular.element(element[0].querySelector('input'));
    input.val(value);
    input.triggerHandler('input');
  };

  const expectAnswerPut = (value) => {
    $httpBackend
      .expectPUT(
        `answers/${answer.id}`,
        (data) => JSON.parse(data).value === value,
      )
      .respond(200, {});
    expectReloadAndClose();
  };

  it('Save sends a typed value that is still in its typing wait', () => {
    const element = compileForm(debouncedInput);
    type(element, 'Typed just now');

    expectAnswerPut('Typed just now');
    scope.$apply(() => scope.submit());
    flushSaveAndReload();

    expectClosedWithReload();
  });

  it('Save sends a waiting value from a question inside a nested form', () => {
    const element = compileForm(`<div ng-form="inner">${debouncedInput}</div>`);
    type(element, 'Nested value');

    expectAnswerPut('Nested value');
    scope.$apply(() => scope.submit());
    flushSaveAndReload();

    expectClosedWithReload();
  });

  it('Save sends a value a question hands over when asked for waiting answers', () => {
    // Stands in for a radio or ethnicity question with its own timer
    const handOver = jasmine.createSpy('handOver').and.callFake(() => {
      answer.value = 'Handed over';
    });
    scope.$new().$on(commitPendingAnswersEvent, handOver);

    expectAnswerPut('Handed over');
    scope.$apply(() => scope.submit());
    flushSaveAndReload();

    expect(handOver).toHaveBeenCalledWith(
      jasmine.objectContaining({ name: commitPendingAnswersEvent }),
    );
    expectClosedWithReload();
  });

  it('Save with nothing changed sends no answers', () => {
    compileForm(debouncedInput);
    spyOn($http, 'put').and.callThrough();
    expectReloadAndClose();

    scope.$apply(() => scope.submit());
    $httpBackend.flush();

    expect($http.put).not.toHaveBeenCalled();
    expectClosedWithReload();
  });

  it('Save & Set as Completed sends the waiting value with the registration', () => {
    spyOn(modalMessage, 'confirm').and.returnValue($q.resolve());
    const element = compileForm(debouncedInput);
    type(element, 'Completed value');

    $httpBackend
      .expectPUT(`registrations/${registrationId}`, (data) => {
        const sent = JSON.parse(data);
        const sentAnswer = _.find(_.flatMap(sent.registrants, 'answers'), {
          id: answer.id,
        });
        return (
          sent.completed === true && sentAnswer.value === 'Completed value'
        );
      })
      .respond(200, {});
    expectReloadAndClose();
    scope.$apply(() => scope.submit(true));
    flushSaveAndReload();

    expect(modalMessage.confirm).toHaveBeenCalledWith(
      jasmine.objectContaining({ title: 'Mark as completed?' }),
    );
    expectClosedWithReload();
  });

  it('Save after changing the registrant type sends the waiting value with the registration', () => {
    const childTypeId = testData.conference.registrantTypes[0].id;

    expect(scope.adminEditRegistrant.registrantTypeId).not.toBe(childTypeId);
    scope.adminEditRegistrant.registrantTypeId = childTypeId;
    const element = compileForm(debouncedInput);
    type(element, 'New type value');

    $httpBackend
      .expectPUT(`registrations/${registrationId}`, (data) => {
        const sent = JSON.parse(data);
        const sentRegistrant = _.find(sent.registrants, {
          id: scope.adminEditRegistrant.id,
        });
        const sentAnswer = _.find(sentRegistrant.answers, { id: answer.id });
        return (
          sentRegistrant.registrantTypeId === childTypeId &&
          sentAnswer.value === 'New type value'
        );
      })
      .respond(200, {});
    expectReloadAndClose();
    scope.$apply(() => scope.submit());
    flushSaveAndReload();

    expectClosedWithReload();
  });

  it('Save works when there is no form on the page', () => {
    expect(scope.editRegistrationForm).toBeUndefined();
    answer.value = 'Changed without a form';

    expectAnswerPut('Changed without a form');

    expect(() => scope.$apply(() => scope.submit())).not.toThrow();
    flushSaveAndReload();

    expectClosedWithReload();
  });
});
