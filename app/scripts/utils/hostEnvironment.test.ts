import fs from 'fs';
import path from 'path';
import template from 'lodash/template';
import {
  indexPageOptions,
  loadWebpackConfig,
} from '../../../__tests__/util/webpackConfig';
import hostnames from './hostnames.json';
import {
  apiEnvironment,
  environmentName,
  isProductionHostname,
} from './hostEnvironment';

const stagingTagManager =
  '&gtm_auth=HdVc1ECyDcAYiRgPfaIcdA&gtm_preview=env-66&gtm_cookies_win=x';

// Render app/index.ejs the way html-webpack-plugin does, with the options
// webpack.config.js gives it in a build.
const renderPage = (): string =>
  template(
    fs.readFileSync(path.resolve(__dirname, '../../index.ejs'), 'utf8'),
    { interpolate: /<%=([\s\S]+?)%>/g },
  )({
    htmlWebpackPlugin: {
      options: indexPageOptions(loadWebpackConfig()),
      files: { webpackManifest: '' },
    },
  });

// Run the page's inline scripts in order, as a browser on `hostname` would.
// Each script gets this page's own window, document and location.
const loadPage = (html: string, hostname: string) => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const pageWindow: Record<string, unknown> = {};
  page.querySelectorAll('script:not([src])').forEach((script) => {
    new Function('window', 'document', 'location', script.textContent ?? '')(
      pageWindow,
      page,
      { hostname },
    );
  });
  const tagManager = page.querySelector<HTMLScriptElement>(
    'script[src^="https://www.googletagmanager.com/"]',
  );
  const banner = page.getElementById('stagingBanner');
  return {
    productionHost: pageWindow.ertProductionHost,
    tagManagerSrc: tagManager?.src,
    bannerShown: banner ? banner.style.display !== 'none' : undefined,
  };
};

// Run the page's inline scripts on a page whose address can change afterwards,
// as it does when the app moves on from the sign in landing address.
const loadPageAt = (html: string, pathname: string) => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const pageWindow: Record<string, unknown> = {};
  const location = { hostname: hostnames.production[0], pathname };
  page.querySelectorAll('script:not([src])').forEach((script) => {
    new Function('window', 'document', 'location', script.textContent ?? '')(
      pageWindow,
      page,
      location,
    );
  });
  return {
    location,
    tagManagerScripts: () =>
      Array.from(
        page.querySelectorAll<HTMLScriptElement>(
          'script[src^="https://www.googletagmanager.com/"]',
        ),
      ).map((script) => script.src),
    tagManagerStarted: () =>
      (pageWindow.dataLayer as Array<{ event?: string }>).some(
        (entry) => entry.event === 'gtm.js',
      ),
  };
};

describe('hostEnvironment', () => {
  describe('environmentName', () => {
    it.each([
      ['www.eventregistrationtool.com', 'production'],
      ['eventregistrationtool.com', 'production'],
      ['stage.eventregistrationtool.com', 'staging'],
      ['localhost', 'localhost'],
      ['preview.example.com', 'preview.example.com'],
    ])('names %s as %s', (hostname, environment) => {
      expect(environmentName(hostname)).toBe(environment);
    });

    it('only matches whole hostnames', () => {
      expect(environmentName('www.eventregistrationtool.com.example.com')).toBe(
        'www.eventregistrationtool.com.example.com',
      );

      expect(environmentName('example-eventregistrationtool.com')).toBe(
        'example-eventregistrationtool.com',
      );
    });
  });

  describe('apiEnvironment', () => {
    it.each([
      ['www.eventregistrationtool.com', 'production'],
      ['eventregistrationtool.com', 'production'],
      ['stage.eventregistrationtool.com', 'staging'],
      ['deploy-preview-12--example.netlify.app', 'preview'],
      ['localhost', 'development'],
      ['127.0.0.1', 'development'],
      ['d111111abcdef8.cloudfront.net', 'development'],
    ])('gives %s the %s API', (hostname, environment) => {
      expect(apiEnvironment(hostname)).toBe(environment);
    });

    // envService's own check() matched these to production, so a page that
    // looked like staging would have taken real payments.
    it.each([
      'rc.eventregistrationtool.com',
      'www.eventregistrationtool.com.example.com',
      'example-eventregistrationtool.com',
    ])('never gives %s the production API', (hostname) => {
      expect(apiEnvironment(hostname)).toBe('development');
    });

    it.each([
      ...hostnames.production,
      ...hostnames.staging,
      'localhost',
      'rc.eventregistrationtool.com',
    ])('agrees with the error report environment on %s', (hostname) => {
      const usesProductionApi = apiEnvironment(hostname) === 'production';
      const reportsProduction = environmentName(hostname) === 'production';

      expect(usesProductionApi).toBe(reportsProduction);
    });
  });

  describe('index.ejs', () => {
    const html = renderPage();

    it('has no build-time switch left', () => {
      expect(html).not.toMatch(/<%/);
      expect(html).not.toContain('ns.html');
    });

    it.each(hostnames.production)(
      'loads the live Tag Manager and hides the banner on %s',
      (hostname) => {
        expect(loadPage(html, hostname)).toEqual({
          productionHost: true,
          tagManagerSrc:
            'https://www.googletagmanager.com/gtm.js?id=GTM-5VHJ5WH',
          bannerShown: false,
        });
      },
    );

    it.each([
      'stage.eventregistrationtool.com',
      'localhost',
      'preview.example.com',
    ])(
      'loads the staging Tag Manager and shows the banner on %s',
      (hostname) => {
        expect(loadPage(html, hostname)).toEqual({
          productionHost: false,
          tagManagerSrc: `https://www.googletagmanager.com/gtm.js?id=GTM-5VHJ5WH${stagingTagManager}`,
          bannerShown: true,
        });
      },
    );

    it.each([
      ...hostnames.production,
      ...hostnames.staging,
      'localhost',
      'www.eventregistrationtool.com.example.com',
    ])('agrees with isProductionHostname on %s', (hostname) => {
      expect(loadPage(html, hostname).productionHost).toBe(
        isProductionHostname(hostname),
      );
    });

    describe('Tag Manager and the sign in landing address', () => {
      const liveTagManager =
        'https://www.googletagmanager.com/gtm.js?id=GTM-5VHJ5WH';

      beforeEach(() => {
        jest.useFakeTimers();
      });

      afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
      });

      it.each(['/', '/eventDashboard', '/register/event-1/page/page-1'])(
        'loads Tag Manager right away on %s',
        (pathname) => {
          const page = loadPageAt(html, pathname);

          expect(page.tagManagerScripts()).toEqual([liveTagManager]);
          expect(page.tagManagerStarted()).toBe(true);
          expect(jest.getTimerCount()).toBe(0);
        },
      );

      // Only /auth/<token> holds a login token.
      it.each(['/auth', '/authors', '/help/auth/token-123'])(
        'does not wait on %s',
        (pathname) => {
          const page = loadPageAt(html, pathname);

          expect(page.tagManagerScripts()).toEqual([liveTagManager]);
          expect(jest.getTimerCount()).toBe(0);
        },
      );

      it('loads nothing while the address is /auth/<token>', () => {
        const page = loadPageAt(html, '/auth/token-123');

        expect(page.tagManagerScripts()).toEqual([]);
        expect(page.tagManagerStarted()).toBe(false);

        jest.advanceTimersByTime(60 * 1000);

        expect(page.tagManagerScripts()).toEqual([]);
        expect(page.tagManagerStarted()).toBe(false);
      });

      it('loads Tag Manager once, soon after the address changes', () => {
        const page = loadPageAt(html, '/auth/token-123');
        jest.advanceTimersByTime(5 * 1000);

        expect(page.tagManagerScripts()).toEqual([]);

        page.location.pathname = '/eventDashboard';
        jest.advanceTimersByTime(100);

        expect(page.tagManagerScripts()).toEqual([liveTagManager]);
        expect(page.tagManagerStarted()).toBe(true);

        // It stops checking once Tag Manager has loaded.
        expect(jest.getTimerCount()).toBe(0);

        jest.advanceTimersByTime(60 * 1000);

        expect(page.tagManagerScripts()).toEqual([liveTagManager]);
      });

      it('never puts the sign in landing address in a Tag Manager request', () => {
        const page = loadPageAt(html, '/auth/token-123');
        jest.advanceTimersByTime(1000);
        page.location.pathname = '/';
        jest.advanceTimersByTime(100);

        expect(page.tagManagerScripts().join(' ')).not.toContain('token-123');
      });
    });
  });
});
