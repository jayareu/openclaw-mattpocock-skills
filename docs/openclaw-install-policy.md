# OpenClaw Install Policy

This adapter keeps the upstream `mattpocock/skills` Git history for auditability and installs only approved subsets into OpenClaw targets.

## Targets

Codex app-server target:

```text
<profile-home>/agents/main/agent/codex-home/skills
```

OpenClaw-global target:

```text
<profile-home>/skills
```

ACP Codex is explicit only and is not included in `--target all`.

## Default Skill Sets

Codex app-server receives the skills listed in the [plugin manifest](../.claude-plugin/plugin.json).
Each sync refreshes `installPolicy.codexAppServer.defaultCount` from that manifest.
Validation checks that the manifest contains exactly the promoted engineering and
productivity skills. A count change does not perform or authorize a live install.

OpenClaw-global receives only:

- `grill-me`
- `handoff`

`teach` and the retired `writing-great-skills` name are intentionally not installed globally by default. Use native OpenClaw skills for global OpenClaw skill maintenance and Codex app-server skills for Codex-local skill work.

When a release retires or renames a managed skill, live promotion archives the old managed directory before installing the current manifest. For v1.2.3, `writing-great-skills` is replaced by `writing-for-agents`; `resolving-merge-conflicts`, `wizard`, `to-questionnaire`, and `wait-what` are promoted into the manifest.

## Explicit-Only Skills

Each directory with a `skills/misc/<name>/SKILL.md` file is optional.
Install these skills only with `--include-misc` or an explicit `--skills <name>`.
Validation checks the exact default and opt-in directories against the current
checkout, so retiring an optional skill does not block updates.

Deprecated, in-progress, and personal skills are never installed by default.

## Safety Rules

- Dry-run is the default.
- Writes require `--apply`.
- Copy is the default live mode.
- Symlink mode is for development only.
- Existing real directories are never replaced unless `--replace` is explicit.
- GitHub repo creation, pushes, live OpenClaw installs, live Codex installs, ACP installs, scheduled automation, and destructive replacements require approval.
