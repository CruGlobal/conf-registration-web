import pageEditorTemplate from './pageEditor.html';
import pageRegistrationTemplate from './pageRegistration.html';
import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';

angular.module('confRegistrationWebApp').directive('page', function ($route) {
  return {
    templateUrl: function () {
      return $route.current.controller === 'eventFormCtrl'
        ? pageEditorTemplate
        : pageRegistrationTemplate;
    },
    restrict: 'E',
    link: function (scope, element) {
      // Hand over every value still in its typing wait. Nested ng-forms, like
      // the address question's, are controls of the page form, so this covers
      // them too. The editor template has no form, so skip it there.
      scope.$on(commitPendingAnswersEvent, function () {
        const form = element.find('form').controller('form');
        if (form) {
          form.$commitViewValue();
        }
      });
    },
  };
});
