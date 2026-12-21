angular
  .module('confRegistrationWebApp')
  .run(function (
    $rootScope,
    $location,
    $window,
    MinistryAdminsCache,
    ProfileCache,
    analytics,
    $timeout,
  ) {
    $rootScope.getMainContentUrl = () => $location.path() + '#main';

    $rootScope.year = new Date().getFullYear();

    // eslint-disable-next-line angular/on-watch
    $rootScope.$on('$locationChangeStart', () => {
      //registration mode
      if (_.includes($location.path(), '/preview/')) {
        $rootScope.registerMode = 'preview';
      } else if (_.includes($location.path(), '/register/')) {
        $rootScope.registerMode = 'register';
      }
    });

    // eslint-disable-next-line angular/on-watch
    $rootScope.$on('$routeChangeSuccess', (event, next) => {
      $rootScope.pageTitle = next.title;
      $rootScope.currentEventName =
        next.locals && next.locals.conference && next.locals.conference.name;

      $window.scrollTo(0, 0); // Scroll to top of page when new page is loaded

      // The sign in landing address holds the login token, and the route moves on right away,
      // so it is not a page to report.
      if (next.originalPath === '/auth/:token') {
        return;
      }

      $timeout(() => {
        analytics.firePageViewEvent();
      });
    });

    $rootScope.isMinistryAdmin = () => !!MinistryAdminsCache.getSync().length;

    $rootScope.globalUser = function () {
      return ProfileCache.globalUser();
    };

    $rootScope.globalGreetingName = function () {
      return ProfileCache.globalGreetingName();
    };

    ProfileCache.getCache();
  });
