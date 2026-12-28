import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

test("validates optional skills from the checkout even when the bucket changes", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "adapter-policy-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  async function put(file, content, mode = 0o644) {
    const path = join(root, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, { mode });
  }
  const skills = ["skills/engineering/tdd", "skills/productivity/grill-me", "skills/productivity/handoff"];
  await put(".claude-plugin/plugin.json", JSON.stringify({ skills }));
  await put(".openclaw/upstream-lock.json", JSON.stringify({
    installPolicy: { codexAppServer: { defaultCount: skills.length }, misc: "explicit-only" }
  }));
  for (const skill of [...skills, "skills/misc/new-optional", "skills/deprecated/qa"]) {
    await put(`${skill}/SKILL.md`, "# Fixture\n");
  }
  await put("skills/misc/README.md", "Optional skills\n");
  // The live validator exercises CLI discovery separately. Keep this fixture offline.
  await put("bin/npx", "#!/bin/sh\nprintf 'tdd\\ngrill-me\\nhandoff\\n'\n", 0o755);
  await mkdir(join(root, "scripts"));
  for (const action of ["install", "validate"]) {
    const file = `scripts/${action}-mattpocock-skills-openclaw.sh`;
    await copyFile(new URL(`../${file}`, import.meta.url), join(root, file));
  }
  const validate = () => execFileSync("bash", ["scripts/validate-mattpocock-skills-openclaw.sh"], {
    cwd: root, encoding: "utf8", env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, TMPDIR: root }
  });
  assert.match(validate(), /include misc expands codex set/);
  await rm(join(root, "skills/misc"), { recursive: true });
  assert.match(validate(), /All OpenClaw Matt Pocock skills validation checks passed/);
});
