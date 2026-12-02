# Safety nets: alerts, rollback, smoke test

What catches a bad deploy, who hears about it, and how to undo it.

## How a change ships

ERT is on Pipeline v2. Merging to `master` deploys nothing.

1. Every night at 05:00 UTC, the **Pipeline v2** workflow builds the tip of `master` into a candidate, like `candidate-2026-12-01-10006`.
2. cru-deploy puts that candidate on stage (https://stage.eventregistrationtool.com).
3. A person on the production `developers` list in cru-terraform (`applications/conf-registration-web/prod/locals.tf`) promotes it with `cru app promote -n conf-registration-web`. That makes it a release, like `release-2026-11-17-10003`. Before you promote, check that the latest **Stage smoke test** run in the Actions tab passed, since a failed nightly run only emails one person.

To build sooner than tonight, run **Pipeline v2** from the Actions tab. `cru app deploys -n conf-registration-web` lists every stage deploy, promote and rollback.

## Who gets told

| What breaks                                    | What notices                                                             | Who hears                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| A new error, or an old one comes back, on prod | Flightdeck alert rules `New production errors`, `Production regressions` | Slack `#fd-ert`                                                                                                       |
| A new error on stage                           | Flightdeck alert rule `New staging errors`                               | Slack `#fd-ert`                                                                                                       |
| eventregistrationtool.com is down              | Datadog synthetic `ERT`, every minute                                    | PagerDuty `ERT`, after 5 minutes down                                                                                 |
| A PR breaks the site                           | GitHub check `Preview smoke test` on the PR                              | The PR's author, as a failed check                                                                                    |
| A stage deploy breaks the site                 | GitHub workflow `Stage smoke test`                                       | The run's actor, by GitHub email. For the nightly build that's whoever last changed its schedule in `pipeline-v2.yml` |

**Owners:** the code owners in `.github/CODEOWNERS`. They watch `#fd-ert` and act on its alerts: fix the error, hand it off, or turn it into a work item.

Errors go to Flightdeck ([ERTWEB](https://flightdeck.cru.org/cru/projects/ERTWEB)) through `app/scripts/errorNotify.js`, tagged `production` or `staging` by hostname. The owners look through them and turn the ones worth fixing into work items. There is no self-healing agent on ERT ([K5](https://flightdeck.cru.org/cru/projects/AIGS/pages/140)).

The alert rules are in cru-terraform at `applications/conf-registration-web/flightdeck.tf` and the synthetic is in `synthetics.tf`. Change who gets told there, not in the Flightdeck or Datadog UI.

## Check the alert path

Run this after changing an alert rule, the Slack channel or `errorNotify.js`.

1. Open https://stage.eventregistrationtool.com.
2. In the browser console run `setTimeout(() => { throw new Error('Safety net test') })`.
3. Within 5 minutes the error shows in ERTWEB under the `staging` environment, and `New staging errors` posts it to `#fd-ert`.

The rule fires once per new kind of error, so the same test message alerts only the first time. Add the date to the message, like `Safety net test 2026-12-02`, to make it new.

## Smoke tests

`scripts/smoke-test.sh` checks a deployed copy of the site:

- the home page loads and starts the Angular app
- the vendor and app JavaScript bundles load
- a page route like `/eventDashboard` loads, not a 404
- the stage API answers and offers Google sign-in

It stops before signing in because CI has no test account. It runs in two places.

**On each PR's preview.** `.github/workflows/preview-smoke-test.yml` waits for the Netlify deploy preview to be ready, then checks it. A PR that breaks the site fails here, before it merges. Previews use the stage API, so if that API is down the check warns instead of failing the PR.

**On stage after each deploy.** `.github/workflows/stage-smoke-test.yml` runs after every successful **Pipeline v2** run. It waits for stage to serve the commit that was built (the `x-amz-meta-cru-sha` header on `index.html`), then checks it. This catches what a preview can't, like a problem in the Pipeline v2 build or the stage bucket. Run it from the Actions tab to check whatever stage serves now.

To run it locally against stage or a preview:

```bash
scripts/smoke-test.sh
scripts/smoke-test.sh "" https://deploy-preview-<PR number>--eventregistrationtool.netlify.app
```

## Roll back

### Production

Put the last good release back. Every release is kept, so this takes minutes and you don't need to revert code first.

```bash
cru app deploys -n conf-registration-web --env production
cru app rollback -n conf-registration-web <release>
```

`<release>` is the full tag or just its number, like `10003`. It opens an Okta sign-in, and only people on the production `developers` list can run it. Files only the newer release had stay in the bucket, but the older page doesn't link to them.

`master` still has the bad commit, so revert it next or the next promote ships it again.

### Stage

Stage always runs a build of `master`, so roll it back by taking the bad change out of `master` and building again:

1. Open a revert PR: `git revert <commit>` for a squash merge, or `git revert -m 1 <merge commit>` for a merge commit.
2. Merge it to `master`.
3. Run `cru app build -n conf-registration-web` to build `master` now instead of at the nightly build. It deploys to stage on its own. It needs push access to this repo; run `cru auth github` once first.
4. When stage serves the new build, the **Stage smoke test** runs on its own. Check it passed, or run `scripts/smoke-test.sh`.

To put an older build back on stage without a new build, DevOps can run [Deploy Candidate (v2)](https://github.com/CruGlobal/cru-deploy/actions/workflows/deploy-candidate.yml) with the older candidate tag and `force` checked. Find the tag with `cru app deploys -n conf-registration-web --env stage`. Builds that were never promoted are deleted after 60 days.

## Drill log

| Date       | Env   | What                                                                                         | Time to roll back                                                                                           | Notes                                                                                                  |
| ---------- | ----- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 2026-12-02 | stage | Merged a test line (#1025), then rolled it back with a revert PR (#1026) and `cru app build` | About 8 min from opening the revert to live on stage (21:52 to 22:00 UTC). Merge to live took about 4.5 min | The revert PR auto-merged on the agent review. The Stage smoke test passed on its own after the build. |
