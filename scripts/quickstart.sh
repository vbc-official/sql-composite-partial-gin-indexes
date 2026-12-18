#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="053"
SKILL_SLUG="sql-composite-partial-gin-indexes"
REPO_URL="https://github.com/vbc-official/sql-composite-partial-gin-indexes.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Query Predicates & Sorts" "Exact WHERE, JOIN, and ORDER BY clauses with operator types (=, IN, >, @>, @@)."
  printf '  - %s: %s\n' "Column Selectivity" "Distinct value counts and distribution skew from pg_stats."
  printf '  - %s: %s\n' "Table Write Profile" "Inserts/updates per second and whether indexed columns are frequently updated (HOT impact)."
  printf '  - %s: %s\n' "Existing Indexes" "Current pg_stat_user_indexes usage stats (idx_scan, idx_tup_read)."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] DDL script using CREATE INDEX CONCURRENTLY with ESR-ordered columns."
  printf '%s\n' "2. [ ] Index redundancy and unused-index cleanup list with pg_stat_user_indexes evidence."
  printf '%s\n' "3. [ ] EXPLAIN (ANALYZE, BUFFERS) proof showing Index Scan or Index-Only Scan adoption."
  printf '%s\n' "4. [ ] Storage and write-throughput impact note."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
