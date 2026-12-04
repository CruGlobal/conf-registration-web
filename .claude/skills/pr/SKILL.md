---
name: pr
description: Push and open the PR, get CI green with the full suite, run agent-review if the repo has it, and stop only when everything the agent can do is done. Remove the answer keys before the review. After the developer merges, watch CI and close the ticket.
disable-model-invocation: true
---

1. Rebase on the latest base branch once, right before the final test run. If
   anything changed, run step 9 of /implement again.
2. Find the base branch. Read git log <base>..HEAD and git diff <base>...HEAD.
3. Get the ticket key from the branch name. Find the spec in
   docs/superpowers/specs/ and the plan in docs/superpowers/plans/.
4. Title: "<KEY> <what changed>", plain words, 80 characters or less.
5. Fill every section of .github/PULL_REQUEST_TEMPLATE.md. Link the spec and
   the plan. List the review's nits and anything left open. Say the answer-key
   folder will be deleted before the review. Say only what the diff and the
   spec show.
6. Push. If the branch has an open PR, update its title and body. If not, open
   one with gh pr create --draft. Netlify builds a deploy preview for every PR
   on the stage API, so the developer can walk the feature there. Make sure the
   PR's CI runs the full suite (see CLAUDE.md).
   Once pr-guard has run, read the tier label (gh pr view --json labels). If it
   is one-way-door and the spec said "Risky: no", tell the developer: the PR is
   a one-way door after all.
7. Watch CI. If a check fails, read its log (gh run view <run-id> --log-failed)
   and decide whether this change caused it: run that test alone, and check
   whether it also fails on the base branch. Fix, push and check again. Tell the
   developer what failed and why.
8. Delete the answer-key folder in its own commit, along with anything that
   existed only for it, and push. Do this before the review: any push after the
   bot approves takes its approval back. Write down the SHA of the commit just
   before the deletion: <last answer-key commit>. For risky work, use the tip
   of answer-key/<KEY> instead.
9. If the repo has agent-review set up (it has .claude/review/config.yml), run
   /agent-review:yolo-review. It reviews the PR, fixes every blocker itself,
   re-reviews and waits for the bot's approval. It needs a clean working tree.
   If it pushed fixes, check CI is green again, and run the answer keys
   locally once more against those fixes: git checkout <last answer-key
   commit> -- <answer-key folder> plus any helpers step 8 deleted. Run them:
   yarn jest <answer-key folder> for the Jest tests, and yarn karma start for
   the Karma specs (Karma loads every spec through test/all-tests.spec.js).
   Then git rm -r --cached those paths and delete them again. Never commit
   them back.
10. Now stop. This is the first time the developer is needed since the spec.
    Give them the PR link, the scenarios to walk on the deploy preview,
    agent-review's result ("Approved", "ready for a human", or the blockers it
    could not fix), the PR's tier label, and anything left open. When they say
    it works, run gh pr ready and request review. A one-way-door PR also needs
    a person from .github/CODEOWNERS to approve: request one.
    Do not merge: the developer merges by hand once GitHub allows it, never
    with an admin override.
    Auto-merge is off unless the developer opts in, and only for a two-way
    door: if the PR has the auto-merge label and the developer has said it
    works, run gh pr merge --auto --squash. GitHub then merges once the checks
    pass and the bot has approved.
    If anything is pushed after the developer tested (a reviewer's changes, a
    fix):
    - Push all the changes, then run step 9 of this skill once. A push takes
      the bot's approval back, so a two-way door cannot merge until this review
      passes again.
    - Wait for pr-guard to run on the new commit, then read the tier label
      again. If it is now one-way-door, turn auto-merge off and ask a code
      owner to approve.
    - Tell the developer what changed. They decide whether to test again. A
      two-way door with auto-merge on merges once the review passes, so say
      this before you push: if they want to test first, run
      gh pr merge --disable-auto and turn it back on when they say it works.
11. Once the PR has actually merged, watch the base branch's CI on the merge
    commit. If this change broke it, revert first, then fix forward.
12. Check the ticket moved to Done, and add a short comment: what shipped and
    the PR link. Return the PR URL.
