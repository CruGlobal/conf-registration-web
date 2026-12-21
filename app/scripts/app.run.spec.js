import 'angular-mocks';

describe('app.run $routeChangeSuccess', () => {
  beforeEach(angular.mock.module('confRegistrationWebApp'));

  let $rootScope, $route, $timeout, $window, analytics;

  // Runs the timers that are waiting, if there are any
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
    _$route_,
    _$timeout_,
    _$window_,
    _analytics_,
  ) => {
    $rootScope = _$rootScope_;
    $route = _$route_;
    $timeout = _$timeout_;
    $window = _$window_;
    analytics = _analytics_;
    spyOn(analytics, 'firePageViewEvent');
    spyOn($window, 'scrollTo');

    // Let the page the app starts on finish loading, then count from zero
    $rootScope.$digest();
    runTimers();
    analytics.firePageViewEvent.calls.reset();
  }));

  // Finishes a route change to one of the app's own routes
  const finishRouteChange = (originalPath) => {
    const route = $route.routes[originalPath];

    expect(route).toBeDefined();

    $rootScope.$broadcast('$routeChangeSuccess', Object.create(route));
    runTimers();
  };

  it('does not report the sign in landing route as a page view', () => {
    finishRouteChange('/auth/:token');

    expect(analytics.firePageViewEvent).not.toHaveBeenCalled();
  });

  it('still sets the title and scrolls up on the sign in landing route', () => {
    finishRouteChange('/auth/:token');

    expect($rootScope.pageTitle).toBe('Signing In');
    expect($window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('reports other routes as page views', () => {
    finishRouteChange('/');

    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(1);

    finishRouteChange('/eventDashboard');

    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(2);
  });

  it('reports the page view only after the route change has finished', () => {
    $rootScope.$broadcast(
      '$routeChangeSuccess',
      Object.create($route.routes['/']),
    );

    expect(analytics.firePageViewEvent).not.toHaveBeenCalled();

    runTimers();

    expect(analytics.firePageViewEvent).toHaveBeenCalledTimes(1);
  });
});
