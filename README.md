# Event Registration Tool (ERT) Web App

[![CI](https://github.com/CruGlobal/conf-registration-web/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/CruGlobal/conf-registration-web/actions/workflows/ci.yml) [![codecov](https://codecov.io/gh/CruGlobal/conf-registration-web/branch/master/graph/badge.svg)](https://codecov.io/gh/CruGlobal/conf-registration-web)
https://www.eventregistrationtool.com | https://stage.eventregistrationtool.com

## Development

### Setting up Node

First, make sure that you have a suitable version of Node.js. This project uses node v22.14.0. To check your node version, run `node --version`. If you don't have node v22.14.0 installed or a suitable version, the recommended way to install it is with [asdf](https://asdf-vm.com/), a development tool version manager.

```bash
# Install asdf and the node plugin
brew install asdf
asdf plugin add nodejs https://github.com/asdf-vm/asdf-nodejs.git

# Integrate it with your shell
# ZSH shell integration is shown here, but for installation instructions for other shells, go to https://asdf-vm.com/guide/getting-started.html#_3-install-asdf
echo -e "\n. $(brew --prefix asdf)/libexec/asdf.sh" >> ${ZDOTDIR:-~}/.zshrc

# IMPORTANT: Close that terminal tab/window and open another one to apply the changes to your shell configuration file

# Install the version of node defined in this project's .tool-versions file
asdf install nodejs

# Check that the node version is now 22.14.0
node --version
```

### Running the local server

If you haven't installed yarn, please install it here: https://yarnpkg.com/en/docs/install.
We use yarn over npm, as yarn for faster installs and to update the yarn lock file

```bash
# Install dependencies
yarn

# Start the server
yarn start
```

Open [`http://localhost:9000`](http://localhost:9000) with your browser to see the result.

### Git hooks

`yarn` installs Git hooks that check your work before it leaves your machine:

- **On commit:** ESLint and Prettier fix and check the files you staged, then TypeScript checks the whole project.
- **On push:** all the tests run, then [gitleaks](https://github.com/gitleaks/gitleaks) scans the commits you're pushing for secrets.

Install gitleaks once with `brew install gitleaks`. Without it, the push hook skips the secrets scan and prints a warning. Old findings that aren't real secrets are listed in `.gitleaksignore`.

### Development Tasks

- `yarn test` to run karma tests
- `yarn lint` to run eslint
- `yarn build` to generate minified output files. These files are output to `/dist`.
- `yarn build:analyze` to open a visualization of bundle sizes after building
- `yarn angular-gettext-extract` to extract strings to `languages/ert.pot` for translation

### Deployment

- Development should be done against `master`. Merging to `master` does not deploy anything by itself.
- Each night, [Pipeline v2](.github/workflows/pipeline-v2.yml) builds the tip of `master` once and deploys that build to staging. You can also run it by hand from the Actions tab, but only on `master` or a `hotfix/<release tag>` branch. The build runs in the production environment, which allows only those branches.
- Production gets the exact build that staging ran when someone promotes it. Nothing is rebuilt for production.
- One build serves both sites. The page picks staging or production settings from the hostname at runtime.
- Both sites serve their source maps next to the bundles, so the browser's devtools show the original source. The `org.cru.public-sourcemaps` label in the `Dockerfile` turns that on. The JavaScript maps also go to the error tracker, which uses them to make stack traces readable.
- The `staging` branch and the "On Staging" label no longer deploy anything.

### Adding dependencies

- Use `yarn add <package-name>` to install app dependencies
- Use `yarn add <package-name> --dev` to install tooling dependencies

### Localhost API

To run against an ERT API server running on your localhost,
edit https://github.com/CruGlobal/conf-registration-web/blob/master/app/scripts/app.js,
replacing https://api.stage.eventregistrationtool.com with http://localhost:8080 in the `vars.development.apiUrl`
property of the object passed to `envServiceProvider.config`.

## Browser Support

Browser and device usage based on GA4 28-day active users for eventregistrationtool.com (Apr 8 – May 5, 2026).

_Last updated: 2026-05-05 · review annually._

**Targeted browsers** (Babel/browserslist `defaults`): the last 2 versions of Chrome, Edge, Firefox (and Firefox ESR), Safari (macOS & iOS), Opera, and Samsung Internet, plus any browser with over 0.5% global usage. Internet Explorer is not supported (IE < 10 is redirected to an unsupported-browser page).

**Usage by browser**

| Browser         | Share |
| :-------------- | :---- |
| Safari          | 39.2% |
| Chrome          | 37.9% |
| (not set)       | 19.2% |
| Edge            | 1.5%  |
| Android Webview | 1.2%  |
| Firefox         | 0.5%  |
| Other           | <1%   |

_`(not set)` is GA4's bucket for traffic it can't attribute to a browser (bots, privacy tooling, stripped user-agents) — not an actual browser._

**Usage by device**

| Device  | Share |
| :------ | :---- |
| Desktop | 53.2% |
| Mobile  | 47.6% |
| Tablet  | 0.4%  |

_Shares are rounded independently and may not sum to exactly 100%._
