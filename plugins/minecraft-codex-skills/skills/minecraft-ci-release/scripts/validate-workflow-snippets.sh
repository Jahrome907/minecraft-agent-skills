#!/usr/bin/env bash
set -euo pipefail

ROOT='.'
STRICT=0
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# MSYS can leave paths with apostrophes untranslated for native Node.
if [[ "$OSTYPE" == msys* ]]; then SCRIPT_DIR="$(cygpath -m "$SCRIPT_DIR")"; fi
YAML_MODULE="$SCRIPT_DIR/vendor/js-yaml.min.cjs"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --root)
      ROOT="${2:-}"
      shift 2
      ;;
    --strict)
      STRICT=1
      shift
      ;;
    --help|-h)
      cat <<'USAGE'
Usage: validate-workflow-snippets.sh [--root <path>] [--strict]

Validates workflow snippets inside SKILL.md:
- extracts fenced yaml/yml code blocks
- checks required workflow keys (name/on/jobs) for workflow-like snippets
- detects unresolved placeholders and obviously broken globs
- checks secret usage vs documented secret list in SKILL.md
- requires remote workflow actions to use a full commit SHA
USAGE
      exit 0
      ;;
    *)
      echo "[FAIL] unknown arg: $1" >&2
      exit 1
      ;;
  esac
done

SKILL_FILE="$ROOT/SKILL.md"
if [[ ! -f "$SKILL_FILE" ]]; then
  echo "[FAIL] missing SKILL.md at $SKILL_FILE"
  exit 1
fi

node - "$SKILL_FILE" "$STRICT" "$YAML_MODULE" <<'NODE'
const fs = require('node:fs');

const skillFile = process.argv[2];
const strict = process.argv[3] === '1';
const yamlModule = process.argv[4];

let yaml;
try {
  yaml = require(yamlModule);
} catch (error) {
  console.error(`[FAIL] missing bundled YAML parser at ${yamlModule}: ${String(error.message || error)}`);
  process.exit(1);
}

const text = fs.readFileSync(skillFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

let failures = 0;
let warnings = 0;

const pass = (msg) => console.log(`[PASS] ${msg}`);
const warn = (msg) => {
  warnings += 1;
  console.log(`[WARN] ${msg}`);
};
const fail = (msg) => {
  failures += 1;
  console.log(`[FAIL] ${msg}`);
};

console.log('=== Workflow Snippet Validator ===');

const blocks = [];
const fenceRe = /```(?:yaml|yml)\n([\s\S]*?)```/g;
let match;
while ((match = fenceRe.exec(text)) !== null) {
  blocks.push(match[1]);
}

if (blocks.length === 0) {
  fail('no yaml/yml fenced code blocks found in SKILL.md');
}

const usedSecrets = new Set();
const documentedSecrets = new Set();

const secretUseRe = /\$\{\{\s*secrets\.([A-Z0-9_]+)\s*\}\}/g;

const lines = text.split(/\r?\n/);
let inSecretSection = false;
for (const line of lines) {
  if (/^##+\s+.*secret/i.test(line)) {
    inSecretSection = true;
    continue;
  }
  if (inSecretSection && /^##+\s+/.test(line)) {
    inSecretSection = false;
  }
  if (!inSecretSection) continue;

  for (const m of line.matchAll(/`([A-Z][A-Z0-9_]{2,})`/g)) {
    documentedSecrets.add(m[1]);
  }
  for (const m of line.matchAll(/\b([A-Z][A-Z0-9_]*(?:TOKEN|SECRET|KEY))\b/g)) {
    documentedSecrets.add(m[1]);
  }
}

const placeholderRe = /(REPLACE_ME|TODO|<[^>]+>|yourname|your-repo|path\/to\/|example\/repo)/i;
const badGlobRe = /\*\*\*|\*\*\/\*\*(?=\/|\s|$)|\.\*\*/;
const mappingLineRe = /^(?:"[^"]+"|'[^']+'|[^:#][^:]*?):(?:\s+.*)?$/;

function checkActionRef(location, action) {
  if (typeof action !== 'string' || !action) {
    fail(`${location} uses must be a non-empty string`);
  } else if (action.startsWith('docker://')) {
    if (!/^docker:\/\/[^@\s]+@sha256:[0-9a-f]{64}$/.test(action)) {
      fail(`${location} Docker action must be pinned to a SHA-256 digest: ${action}`);
    }
  } else if (!action.startsWith('./') && !action.startsWith('$/')) {
    if (!action.includes('@')) {
      fail(`${location} action reference is missing a ref: ${action}`);
    } else if (!/@[0-9a-f]{40}$/.test(action)) {
      fail(`${location} action must be pinned to a full commit SHA: ${action}`);
    }
  }
}

function inspectBlock(block) {
  const topLevelKeys = new Set();
  const lines = block.split(/\r?\n/);
  const significantIndents = [];

  for (const line of lines) {
    if (!line.trim()) continue;

    const indent = line.match(/^ */)[0].length;
    const trimmed = line.slice(indent);
    if (!trimmed || trimmed.startsWith('#')) continue;
    significantIndents.push(indent);
  }

  const baseIndent = significantIndents.length > 0 ? Math.min(...significantIndents) : 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    if (!line.trim()) continue;

    const indent = line.match(/^ */)[0].length;
    const trimmed = line.slice(indent);

    if (!trimmed || trimmed.startsWith('#')) continue;

    if (indent === baseIndent && mappingLineRe.test(trimmed)) {
      topLevelKeys.add(trimmed.split(':', 1)[0].trim().replace(/^['"]|['"]$/g, ''));
    }
  }

  return { topLevelKeys };
}

blocks.forEach((block, idx) => {
  const label = `block #${idx + 1}`;
  const { topLevelKeys } = inspectBlock(block);
  const isWorkflowLike = topLevelKeys.has('jobs') || topLevelKeys.has('on');
  const blockLines = block.split(/\r?\n/);

  if (isWorkflowLike) {
    let parsed;
    try {
      parsed = yaml.load(block);
    } catch (error) {
      const message = String(error.message || error).split('\n')[0];
      fail(`${label} is not valid YAML: ${message}`);
      return;
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      fail(`${label} is not valid YAML: top-level workflow document must be a mapping`);
      return;
    }

    const parsedTopLevelKeys = new Set(Object.keys(parsed));
    if (!parsedTopLevelKeys.has('name')) fail(`${label} missing top-level \`name:\``);
    if (!parsedTopLevelKeys.has('on')) fail(`${label} missing top-level \`on:\``);
    if (!parsedTopLevelKeys.has('jobs')) fail(`${label} missing top-level \`jobs:\``);

    for (const secretMatch of block.matchAll(secretUseRe)) {
      usedSecrets.add(secretMatch[1]);
    }

    for (const [jobId, job] of Object.entries(parsed.jobs ?? {})) {
      const location = `${label} jobs.${jobId}`;
      if (Object.hasOwn(job ?? {}, 'uses')) checkActionRef(`${location}.uses`, job.uses);
      if (!Array.isArray(job?.steps)) continue;
      job.steps.forEach((step, index) => {
        if (Object.hasOwn(step ?? {}, 'uses')) {
          checkActionRef(`${location}.steps[${index}].uses`, step.uses);
        }
      });
    }
  }

  if (placeholderRe.test(block)) {
    fail(`${label} contains unresolved placeholder text`);
  } else {
    pass(`${label} has no obvious placeholder tokens`);
  }

  if (badGlobRe.test(block)) {
    warn(`${label} contains suspicious glob pattern`);
  }

  blockLines.forEach((line, lineIdx) => {
    if (/\t/.test(line)) {
      fail(`${label} line ${lineIdx + 1} contains tab indentation`);
    }
    if (/^ +/.test(line)) {
      const spaces = line.match(/^ +/)[0].length;
      if (spaces % 2 !== 0) {
        warn(`${label} line ${lineIdx + 1} uses odd indentation (${spaces} spaces)`);
      }
    }
  });
});

if (usedSecrets.size > 0) {
  pass(`found ${usedSecrets.size} workflow secret reference(s)`);
}

for (const secret of usedSecrets) {
  if (!documentedSecrets.has(secret)) {
    fail(`secret used but not documented in a Secrets section: ${secret}`);
  }
}

if (failures > 0) {
  console.log(`[FAIL] workflow snippet validation failed with ${failures} error(s) and ${warnings} warning(s)`);
  process.exit(1);
}

if (strict && warnings > 0) {
  console.log(`[FAIL] workflow snippet strict mode failed on ${warnings} warning(s)`);
  process.exit(1);
}

console.log(`[PASS] workflow snippet validation passed with ${warnings} warning(s)`);
NODE
