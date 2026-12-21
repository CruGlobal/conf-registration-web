import 'angular-mocks';

// The form save banner goes through the HTML sanitizer when it shows text
// that came from the API. These tests render the banner the way the page does.
describe('AUD-160 eventForm save banner', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let $compile, $httpBackend, $timeout, scope, banner;
  beforeEach(
    angular.mock.inject(function (
      $rootScope,
      $controller,
      $q,
      _$compile_,
      _$httpBackend_,
      _$timeout_,
      testData,
    ) {
      $compile = _$compile_;
      $httpBackend = _$httpBackend_;
      $timeout = _$timeout_;
      delete window.__marker;

      scope = $rootScope.$new();
      $controller('eventFormCtrl', {
        $scope: scope,
        conference: { ...testData.conference },
        blockTagTypeService: {
          loadBlockTagTypes: () => $q.resolve(testData.blockTagTypes),
          blockTagTypes: () => testData.blockTagTypes,
          clearCache: () => {},
        },
      });

      // Let the controller record the starting state of the form
      scope.$digest();
    }),
  );

  afterEach(() => {
    if (banner) {
      banner
        .querySelectorAll('[onerror]')
        .forEach((node) => node.removeAttribute('onerror'));
      banner.remove();
      banner = undefined;
    }
    scope.$destroy();
    delete window.__marker;
  });

  // Change the form and let the save finish with the given API response
  const saveWithResponse = (status, data) => {
    $httpBackend.expectPUT(/^conferences\/.+$/).respond(status, data);
    scope.$apply(() => {
      scope.conference.name = 'Updated';
    });
    $timeout.flush();
    $httpBackend.flush(1);
  };

  // Render the banner the same way eventForm.html does
  const renderBanner = () => {
    banner = $compile('<div ng-bind-html="notify.message"></div>')(scope)[0];
    scope.$digest();
    return banner;
  };

  const reportImageLoadFailures = (element) => {
    element
      .querySelectorAll('img')
      .forEach((img) => img.dispatchEvent(new Event('error')));
  };

  const apiMessage =
    'Name is <b id="m1">too long</b><img src="x" onerror="window.__marker = 1">';

  it('shows the bold prefix and the text of an API error message', () => {
    saveWithResponse(500, { error: { message: apiMessage } });
    const element = renderBanner();

    expect(scope.notify.class).toBe('alert-danger');
    expect(element.querySelector('strong').textContent).toBe('Error');
    expect(element.textContent).toContain('Name is too long');
  });

  it('does not render event handler or id attributes from an API error message', () => {
    saveWithResponse(500, { error: { message: apiMessage } });
    const element = renderBanner();

    expect(element.querySelector('strong').textContent).toBe('Error');
    expect(element.querySelectorAll('[onerror]').length).toBe(0);
    expect(element.querySelectorAll('[id]').length).toBe(0);
  });

  it('does not run code from an API error message', () => {
    saveWithResponse(500, { error: { message: apiMessage } });
    const element = renderBanner();
    reportImageLoadFailures(element);

    expect(element.querySelector('strong').textContent).toBe('Error');
    expect(window.__marker).toBeUndefined();
  });

  it('does not render script elements from an API error message', () => {
    saveWithResponse(500, {
      error: { message: 'Before<script>window.__marker = 3</script> after' },
    });
    const element = renderBanner();

    expect(element.textContent).toContain('Before');
    expect(element.textContent).toContain('after');
    expect(element.querySelectorAll('script').length).toBe(0);
  });

  it('shows HTML entities in an API error message as their characters', () => {
    saveWithResponse(500, {
      error: { message: 'Child&#39;s age is required' },
    });
    const element = renderBanner();

    expect(element.textContent).toBe("Error Child's age is required");
  });

  it('shows the fallback text when the API sends no error message', () => {
    saveWithResponse(500, '');
    const element = renderBanner();

    expect(element.querySelector('strong').textContent).toBe('Error');
    expect(element.textContent).toBe('Error Update failed.');
  });

  it('keeps the bold prefix of the saved banner', () => {
    saveWithResponse(204, '');
    const element = renderBanner();

    expect(scope.notify.class).toBe('alert-success');
    expect(element.querySelector('strong').textContent).toBe('Saved!');
    expect(element.textContent).toBe('Saved! Your form has been saved.');
  });
});
