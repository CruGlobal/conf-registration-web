# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack and commands

AngularJS 1.8 with React 18 components bridged in, Webpack 5, Karma for AngularJS specs and Jest for React and TypeScript. Node and Yarn 4 versions are in `.tool-versions` and `.yarnrc.yml`. Use Yarn, never npm.

- Test one Jest file: `yarn jest app/scripts/hooks/useWatch.test.ts`
- Test one Karma spec: Karma always loads every spec through `test/all-tests.spec.js`, so focus one with `fdescribe` while you work and remove it before you commit

**Preflight:** `yarn install --immutable && yarn lint:ts && yarn jest app/scripts/hooks/useWatch.test.ts`. If that passes, the box can build and test.

**Demo data:** there is no local database. `yarn start` talks to the staging API, so walk features with a staging account and a staging event. Ask the developer for one; never create or guess one.

**Full suite on a PR:** the CI workflow runs every test on every PR. Nothing to turn on.

**Hooks:** pre-commit runs lint-staged and the typecheck. Pre-push runs the full test suite and gitleaks. Do not skip them with `--no-verify`.

### Core Development

- `yarn start` - Start webpack dev server on http://localhost:9000
- `yarn build` - Generate production build to `/dist`
- `yarn build:analyze` - Build with bundle analyzer visualization

### Testing & Quality

- `yarn test` - Run both Karma (AngularJS) and Jest (React/TypeScript) test suites
- `yarn lint` - Run ESLint on app and test files
- `yarn lint:ts` - Run TypeScript compiler type checking
- `yarn prettier:check` - Check code formatting
- `yarn prettier:write` - Auto-format code

### Internationalization

- `yarn angular-gettext-extract` - Extract strings for translation to `languages/ert.pot`

### Next.js Integration (Experimental)

- `yarn next:dev` - Run Next.js development server
- `yarn next:build` - Build Next.js application
- `yarn next:start` - Start Next.js production server

## Architecture Overview

### Hybrid Framework Structure

This is a **hybrid application** combining AngularJS (legacy) with React components and Next.js integration:

- **AngularJS 1.8** - Main application framework with controllers, directives, and services
- **React 18** - New components integrated via `react2angular` and `angular2react`
- **Next.js 12** - Experimental integration for new pages
- **TypeScript** - Used for newer components and services
- **Webpack 5** - Primary build system

### Directory Structure

#### Core Application (`/app`)

- `app/scripts/main.js` - Main entry point importing all modules
- `app/scripts/app.module.js` - AngularJS module definition and dependencies
- `app/scripts/app.config.js` - Routing configuration and environment setup
- `app/features/<feature>/` - One folder per route: its controller (`<feature>.controller.js` or `.ts`), its `.html` templates, and its Karma spec (`<feature>.controller.spec.js`)
- `app/scripts/components/` - Mix of React components and AngularJS components
- `app/scripts/services/` - AngularJS services and API interactions
- `app/scripts/directives/` - AngularJS directives
- `app/scripts/utils/` - Utility functions
- `app/scripts/hooks/` - React hooks

#### Next.js Integration (`/pages`)

- `pages/` - Next.js pages (experimental feature)
- `pages/_app.page.tsx` - Next.js app wrapper
- `pages/_document.page.tsx` - Custom document structure

#### Testing

- Tests sit next to the code they test: `*.spec.js` (Karma/Jasmine) for AngularJS controllers, directives, services, and filters, including `.ts` ones; `*.test.ts(x)` (Jest) for React components and hooks under `app/scripts/`
- `test/spec/` - Shared Karma fixtures and setup (`testData.spec.js`, `mockHttpBackend.spec.js`)
- `__tests__/` - Shared Jest fixtures and setup (`fixtures.ts`, `util/setup.ts`)
- Uses dual test runners: **Karma** for AngularJS, **Jest** for React

### Key Technologies & Dependencies

#### Frontend Frameworks

- AngularJS with UI-Bootstrap, UI-Tree, angular-gettext for i18n
- React with react-bootstrap
- Bootstrap 3 (SASS-based styling)

#### Build Tools

- Webpack 5 with dev server
- Babel for JavaScript/TypeScript transpilation
- SASS/CSS processing
- Image optimization and favicon generation

#### Payment Integration

- `@cruglobal/cru-payments` for payment processing
- Rollbar for error tracking

### Development Patterns

#### Component Integration

- React components are wrapped for AngularJS using `react2angular`
- AngularJS components can be used in React via `angular2react`
- TypeScript definitions in `/types` directory
- Custom Angular wrapper files named `*_angular.ts`

#### Environment Configuration

Environment-specific settings in `app.config.js`:

- Development: `localhost` with staging API
- Staging: `stage.eventregistrationtool.com`
- Production: `www.eventregistrationtool.com`

#### Code Style

- ESLint with Angular and React plugins
- Prettier for consistent formatting
- Husky for pre-commit hooks
- TypeScript strict mode is on (`"strict": true` in `tsconfig.json`); `.js` files are not type-checked

### API Integration

- RESTful API integration via AngularJS services
- HTTP interceptors for authentication, error handling, and validation
- Default staging API: `https://api.stage.eventregistrationtool.com`
- Local development can be configured to use `http://localhost:8080`

### Testing Strategy

- **Karma + Jasmine** for AngularJS components and services
- **Jest + Testing Library** for React components and TypeScript code
- Coverage collection configured for TypeScript files
- Test files: `*.spec.js` (Karma) and `*.test.ts/tsx` (Jest)

## Agent workflow

`/spec`, then `/answer-key`, then `/implement`, then `/pr`. The skills are in `.claude/skills/`.

- The builder never writes the tests it is graded by. The checker writes the unit tests and reviews; it never writes app code.
- Answer-key tests live in `app/scripts/answer-key/<KEY>/`, where both Karma (`*.spec.js`) and Jest (`*.test.ts(x)`) find them. Never special-case inputs to make tests pass. Once the build starts, nobody edits an answer key without the developer's OK.
- The session commits.
- At each step, post one line: what is done, what is next.
- `/pr` runs `/agent-review:yolo-review` once the PR is up (config is in `.claude/review/`). The developer merges by hand. Auto-merge is opt-in: only on a two-way door with the `auto-merge` label, after the developer says it works, and GitHub still waits for green checks and the bot's approval.

## One-way-door paths

A mistake here moves money, touches card data, or breaks sign-in, and can't be cleanly undone. Work that touches these uses the stricter setup in `.claude/skills/implement/SKILL.md`, and a code owner must approve the PR.

`.github/CODEOWNERS` holds the exact paths. A path is a one-way door when CODEOWNERS gives it an owner; the two lines with no owner at the end are carve-outs. pr-guard reads it to set the one-way-door label. `human_approval` in `.claude/review/config.yml` lists the same paths so the agent-review bot never approves these PRs. Add or remove a path in both files together, not here. The list covers:

- Cards: the cru-payments calls, the card form, the payment options setting and the files that pick production TSYS (`app.config.js` also registers the auth interceptors)
- Refunds, admin payments and the cash/check report lock, which marks payments as reported to finance
- Staff account transfers, the staff account search that fills in the account number, and journal uploads
- Promo codes and promo reports, which save discount amounts and accounting codes
- Checkout: `reviewRegistration.controller.js` charges the card and saves the promo list
- Login, Google sign-in, the auth interceptors and `httpUrlInterceptor.js`, which decides which hosts get the login token
- Error reporting, build and deploy config where secrets are in reach
- The guardrail files: CI, hooks, Claude config, CLAUDE.md, the gitleaks ignore list and the ESLint config

Tests follow their folder: a test inside an owned folder is a one-way door too. A test next to a single owned file is not, unless CODEOWNERS lists it.

## Do-not-touch list

- `yarn.lock` and `.yarn/releases/`: change them only through `yarn add`, `yarn remove` or `yarn up`.
- `languages/ert.pot`: made by `yarn angular-gettext-extract`. Change the strings in the code and regenerate.
- `.gitleaksignore` and `npmAuditIgnoreAdvisories` in `.yarnrc.yml`: never add entries to hide a new secret or a new advisory.
- `dist/` and `coverage/`: built output.
- `.env` files: never commit them.
