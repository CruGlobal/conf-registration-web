import 'angular-mocks';
import { removeSignInCookies, writeCookie } from './helpers';

// AUD-160 criterion 8: the sign in landing route does not count as a page
// view. Every other route still does.

const startedValue = 'started_0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ';

describe('AUD-160 criterion 8: page views and the sign in landing route', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let $rootScope, $location, $route, $timeout, analytics;

  beforeEach(() => {
    removeSignInCookies();
  });

  const runTimers = () => {
    try {
      $timeout.flush();
    } catch (error) {
      if (!/No deferred tasks to be flushed/.test(error.message)) {
        throw error;
      }
    }
  };

  beforeEach(inject((
    _$rootScope_,
    _$location_,
    _$route_,
    _$timeout_,
    _analytics_,
    $q,
    $httpBackend,
    MinistriesCache,
  ) => {
    $rootScope = _$rootScope_;
    $location = _$location_;
    $route = _$route_;
    $timeout = _$timeout_;
    analytics = _analytics_;
    spyOn(analytics, 'firePageViewEvent');

    spyOn(MinistriesCache, 'get').and.returnValue($q.resolve([]));
    $httpBackend.whenGET('ministries/admin').respond(200, []);
    // The profile answer is left waiting, so the landing route is still the
    // current route when the page view timer runs.
    $httpBackend
      .whenGET('profile')
      .respond(200, { authProviderType: 'GOOGLE' });

    // Let the page the app starts on finish loading, then count from zero.
    $rootScope.$digest();
    runTimers();
    analytics.firePageViewEvent.calls.reset();
  }));

  afterEach(() => {
    removeSignInCookies();
  });

  // Builds the object ngRoute hands to $routeChangeSuccess for a route.
  const currentRouteFor = (originalPath, params) => {
    const route = $route.routes[originalPath];

    expect(route).toBeDefined();

    return angular.extend(Object.create(route), {
      params,
      pathParams: params,
      locals: {},
      // eslint-disable-next-line angular/no-private-call
      $$route: route,
    });
  };

  const finishRouteChange = (originalPath, params) => {
    $rootScope.$broadcast(
      '$routeChangeSuccess',
      currentRouteFor(originalPath, params),
    );
    $rootScope.$digest();
    runTimers();
  };

  it('does not fire a page view when the route is /auth/:token', () => {
    finishRouteChange('/auth/:token', { token: 'token-from-address' });

    expect(analytics.firePageViewEvent).not.toHaveBeenCalled();
  });

  it('does not fire a page view while the browser is on the sign in landing address', () => {
    writeCookie('crsSignInState', startedValue);
    $location.url('/auth/token-from-address?clientState=' + startedValue);
    $rootScope.$digest();
    runTimers();

    expect($location.path()).toBe('/auth/token-from-address');
    expect(analytics.firePageViewEvent).not.toHaveBeenCalled();
  });

  it('still fires a page view for the welcome page', () => {
    finishRouteChange('/', {});

    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(1);
  });

  it('still fires a page view for an event page', () => {
    finishRouteChange('/register/:conferenceId/page/:pageId?', {
      conferenceId: 'event-1',
    });

    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(1);
  });

  it('still fires a page view when the browser goes to another page', () => {
    $location.url('/help');
    $rootScope.$digest();
    runTimers();

    expect($location.path()).toBe('/help');
    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(1);
  });
});
