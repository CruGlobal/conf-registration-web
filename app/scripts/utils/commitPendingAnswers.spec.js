import 'angular-mocks';
import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';
import { commitPendingAnswers } from 'scripts/utils/commitPendingAnswers';

describe('commitPendingAnswers', () => {
  let scope;

  beforeEach(angular.mock.module('confRegistrationWebApp'));

  beforeEach(inject(($rootScope) => {
    scope = $rootScope.$new();
  }));

  it('asks questions in child scopes to hand over waiting answers', () => {
    const handOver = jasmine.createSpy('handOver');
    scope.$new().$new().$on(commitPendingAnswersEvent, handOver);

    commitPendingAnswers(scope);

    expect(handOver).toHaveBeenCalledTimes(1);
  });

  it('commits the form it is given', () => {
    const form = jasmine.createSpyObj('form', ['$commitViewValue']);

    commitPendingAnswers(scope, form);

    expect(form.$commitViewValue).toHaveBeenCalledTimes(1);
  });

  it('still asks for waiting answers when no form is given', () => {
    const handOver = jasmine.createSpy('handOver');
    scope.$new().$on(commitPendingAnswersEvent, handOver);

    expect(() => commitPendingAnswers(scope)).not.toThrow();
    expect(handOver).toHaveBeenCalledTimes(1);
  });
});
