import 'angular-mocks';
import pageEditorTemplate from './pageEditor.html';
import pageRegistrationTemplate from './pageRegistration.html';
import { commitPendingAnswersEvent } from 'scripts/constants/registrationEvents';
import { Rollbar } from 'scripts/errorNotify.js';

describe('Directive: page', () => {
  let $compile, $rootScope, $templateCache, $route, $document;
  let scope, element, goToNext, previousPage, canGoToNext;

  beforeEach(angular.mock.module('confRegistrationWebApp'));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$templateCache_,
    _$route_,
    _$document_,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $templateCache = _$templateCache_;
    $route = _$route_;
    $document = _$document_;
  }));

  beforeEach(() => {
    goToNext = jasmine.createSpy('goToNext');
    previousPage = jasmine.createSpy('previousPage');
    // RegistrationCtrl's real rule is tested in its own spec. Here a spy
    // only proves the template asks canGoToNext before it lets Continue run.
    canGoToNext = jasmine.createSpy('canGoToNext').and.returnValue(true);
  });

  afterEach(() => {
    if (element) {
      element.remove();
      element = undefined;
    }
  });

  const render = (controllerName) => {
    $route.current = { controller: controllerName };
    scope = $rootScope.$new();
    scope.page = { id: 'page-1', blocks: [] };
    // The template also reads these for its labels and the invalid-page note
    scope.savingAnswers = false;
    scope.pageIsValid = () => true;
    scope.canGoToNext = canGoToNext;
    scope.nextPage = () => undefined;
    scope.previousPage = previousPage;
    scope.goToNext = goToNext;
    element = $compile('<div><page></page></div>')(scope);
    // Attach to the document so clicking a submit button submits its form
    angular.element($document[0].body).append(element);
    scope.$digest();
  };

  const form = () => element[0].querySelector('form');
  const continueButton = () => form().querySelector('button[type="submit"]');

  describe('on a registration page', () => {
    describe('when asked to hand over waiting answers', () => {
      // A stand-in page template with a waiting text box, and one inside a
      // nested form, like the address question.
      beforeEach(() => {
        $templateCache.put(
          pageRegistrationTemplate,
          `<form novalidate>
            <input id="outer" ng-model="answers.outer" ng-model-options="{ debounce: 1000 }">
            <ng-form name="nested">
              <input id="inner" ng-model="answers.inner" ng-model-options="{ debounce: 1000 }">
            </ng-form>
          </form>`,
        );
        render('RegistrationCtrl');
        scope.answers = { outer: 'old outer', inner: 'old inner' };
        scope.$digest();
      });

      const typeInto = (selector, value) => {
        const input = element[0].querySelector(selector);
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };

      it('passes along values that are still waiting, in nested forms too', () => {
        typeInto('#outer', 'new outer');
        typeInto('#inner', 'new inner');

        expect(scope.answers).toEqual({
          outer: 'old outer',
          inner: 'old inner',
        });

        scope.$apply(() => scope.$broadcast(commitPendingAnswersEvent));

        expect(scope.answers).toEqual({
          outer: 'new outer',
          inner: 'new inner',
        });
      });
    });

    describe('Continue', () => {
      beforeEach(() => render('RegistrationCtrl'));

      it('runs goToNext once for one click', () => {
        continueButton().click();

        expect(scope.goToNext).toHaveBeenCalledTimes(1);
      });

      it('asks canGoToNext about this page', () => {
        expect(scope.canGoToNext).toHaveBeenCalledWith('page-1');
      });

      it('disables Continue when canGoToNext says no', () => {
        expect(continueButton().disabled).toBe(false);

        scope.$apply(() => scope.canGoToNext.and.returnValue(false));

        expect(continueButton().disabled).toBe(true);
      });

      it('runs goToNext once when the form is submitted twice while saving (double click or Enter twice)', () => {
        // Once saving starts, canGoToNext says no
        scope.goToNext.and.callFake(() => {
          scope.canGoToNext.and.returnValue(false);
        });

        form().requestSubmit();
        form().requestSubmit();

        expect(scope.goToNext).toHaveBeenCalledTimes(1);
      });

      it('does not run goToNext when the form is submitted while canGoToNext says no', () => {
        scope.$apply(() => scope.canGoToNext.and.returnValue(false));

        form().requestSubmit();

        expect(scope.canGoToNext).toHaveBeenCalledWith('page-1');
        expect(scope.goToNext).not.toHaveBeenCalled();
      });

      it('does not submit the page when Enter is pressed in a text area', () => {
        const textarea = $document[0].createElement('textarea');
        form().prepend(textarea);
        ['keydown', 'keypress', 'keyup'].forEach((type) => {
          textarea.dispatchEvent(
            new KeyboardEvent(type, {
              key: 'Enter',
              code: 'Enter',
              keyCode: 13,
              which: 13,
              bubbles: true,
            }),
          );
        });

        expect(scope.goToNext).not.toHaveBeenCalled();
      });

      it('Go Back does not submit the page', () => {
        const goBack = Array.from(form().querySelectorAll('button')).find(
          (b) => b.textContent.trim() === 'Go Back',
        );
        goBack.click();

        expect(scope.previousPage).toHaveBeenCalledTimes(1);
        expect(scope.goToNext).not.toHaveBeenCalled();
      });
    });
  });

  describe('in the form editor, which has no page form', () => {
    beforeEach(() => {
      // Errors in event listeners go to $exceptionHandler, which reports them
      spyOn(Rollbar, 'error');
      // A stand-in editor template: the real one needs the editor's
      // drag-and-drop tree around it. Like the real one, it has no <form>.
      $templateCache.put(
        pageEditorTemplate,
        '<div><input ng-model="page.title"></div>',
      );
      render('eventFormCtrl');
    });

    it('does nothing when asked to hand over waiting answers', () => {
      expect(element[0].querySelector('input')).not.toBeNull();
      expect(form()).toBeNull();

      expect(() =>
        scope.$apply(() => scope.$broadcast(commitPendingAnswersEvent)),
      ).not.toThrow();

      expect(Rollbar.error).not.toHaveBeenCalled();
    });
  });
});
