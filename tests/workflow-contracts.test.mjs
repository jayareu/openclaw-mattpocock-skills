import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const workflowDir = join(repoRoot, ".github", "workflows");
const workflowNames = [
  "check-upstream-staleness.yml",
  "release.yml",
  "sync-upstream-release.yml",
  "validate.yml"
];

function workflow(name) {
  return readFileSync(join(workflowDir, name), "utf8");
}

test("validates an upstream candidate before pushing or opening a PR", () => {
  const text = workflow("sync-upstream-release.yml");
  const validateIndex = text.indexOf("name: Validate adapter");
  const pushIndex = text.indexOf("name: Push sync branch");
  const prIndex = text.indexOf("name: Open or update pull request");

  assert.notEqual(validateIndex, -1);
  assert.notEqual(pushIndex, -1);
  assert.notEqual(prIndex, -1);
  assert.ok(validateIndex < pushIndex, "validation must precede branch push");
  assert.ok(validateIndex < prIndex, "validation must precede PR mutation");
});

test("validates pull requests and main pushes", () => {
  const text = workflow("validate.yml");
  assert.match(text, /pull_request:/);
  assert.match(text, /push:/);
  assert.match(text, /npm test/);
  assert.match(text, /validate-mattpocock-skills-openclaw\.sh/);
  assert.match(text, /security-scan\.sh/);
  assert.match(text, /git diff --check/);
});

test("pins every referenced GitHub Action to an immutable commit", () => {
  for (const name of workflowNames) {
    const usesLines = workflow(name).split("\n").filter((line) => line.trim().startsWith("uses:"));
    assert.ok(usesLines.length > 0, `${name} must use at least one Action`);
    for (const line of usesLines) {
      assert.match(line, /uses:\s+[\w.-]+\/[\w.-]+@[0-9a-f]{40}(?:\s+#\s+v[^\s]+)?\s*$/i, `${name}: ${line.trim()}`);
    }
  }
});

test("keeps stable publication isolated from unreleased main", () => {
  const release = workflow("release.yml");
  assert.match(release, /ref: adapter-releases/);
  assert.match(release, /gh release view --repo mattpocock\/skills --json tagName --jq \.tagName/);
  assert.match(release, /--tag "\$tag" --apply/);
  assert.match(release, /gh release create/);
  assert.match(release, /--verify-tag/);
  assert.ok(release.indexOf("name: Validate exact release candidate") < release.indexOf("name: Publish validated stable release"));
  assert.match(workflow("sync-upstream-release.yml"), /--main --apply/);
  assert.match(workflow("sync-upstream-release.yml"), /--expected-sha/);
});

test("backports only the reviewed sync fix when advancing beyond the published v1.3.2", () => {
  const release = workflow("release.yml");
  const guard = release.indexOf('if [ "$base" = "8985b2986a7e2278314a342eb26e8e9226203346" ] && [ "$tag" != "v1.3.2" ]');
  const pick = release.indexOf("git cherry-pick -x ");
  const apply = release.indexOf('--tag "$tag" --apply');
  assert.ok(guard >= 0 && guard < pick && pick < apply);
  assert.match(release, /git cherry-pick -x 5cf76e2e363c78343ea5067f8a1604a49890caf5\n/);
  assert.match(release, /test "\$\(git rev-parse 'FETCH_HEAD\^\{commit\}'\)" = "\$candidate"/);
});
