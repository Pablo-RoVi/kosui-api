/**
 * Clasificador de PR (Docs/11-git-ci-cd.md §9.1): decide qué pipeline corre.
 *   none  → solo documentación o imágenes
 *   light → typecheck, lint, unit tests, build
 *   full  → ligero + integración, migraciones, reglas entre módulos, auditoría, E2E, imagen Docker
 *
 * Uso en CI: node scripts/ci/classify.mjs <base-sha> <head-sha>
 * Lee las etiquetas del PR de la variable PR_LABELS (JSON) y escribe `pipeline=<x>` en GITHUB_OUTPUT.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FULL_PATHS = [
  /(^|\/)migrations\//,
  /^drizzle\//,
  /^src\/modules\/identity\//,
  /^src\/modules\/integrations\//,
  /^infra\//,
  /^\.github\/workflows\//,
  /(^|\/)Dockerfile[^/]*$/,
  /(^|\/)docker-compose[^/]*\.ya?ml$/,
  /^package\.json$/,
  /^pnpm-lock\.yaml$/,
  /^src\/.*\/domain\//,
  /^src\/platform\//,
  /^src\/proxy\.ts$/,
  /^src\/app\/admin\//,
];

const DOCS_ONLY = [
  /\.md$/i,
  /^Docs\//,
  /\.(png|jpe?g|gif|svg|webp|ico)$/i,
  /^\.github\/(ISSUE_TEMPLATE|pull_request_template)/,
];

const SMALL_DIFF_LINES = 200;

/**
 * @param {{ files: string[], commits: string[], labels: string[], changedLines: number }} input
 * @returns {{ pipeline: 'none' | 'light' | 'full', reason: string }}
 */
export function classify({ files, commits, labels, changedLines }) {
  if (labels.includes('ci:full')) return { pipeline: 'full', reason: 'etiqueta ci:full' };
  if (labels.includes('ci:skip-heavy')) return { pipeline: 'light', reason: 'etiqueta ci:skip-heavy' };
  if (files.length === 0) return { pipeline: 'light', reason: 'sin archivos detectados' };

  const critical = files.find((file) => FULL_PATHS.some((re) => re.test(file)));
  if (critical) return { pipeline: 'full', reason: `ruta crítica: ${critical}` };

  const breaking = commits.find((msg) => /^[a-z]+(\([^)]*\))?!:/.test(msg) || /BREAKING CHANGE/.test(msg));
  if (breaking) return { pipeline: 'full', reason: 'BREAKING CHANGE' };
  const feat = commits.find((msg) => /^feat(\([^)]*\))?:/.test(msg));
  if (feat) return { pipeline: 'full', reason: 'commit feat' };

  if (files.every((file) => DOCS_ONLY.some((re) => re.test(file)))) {
    return { pipeline: 'none', reason: 'solo documentación o imágenes' };
  }
  if (changedLines >= SMALL_DIFF_LINES) {
    return {
      pipeline: 'light',
      reason: `cambio de ${changedLines} líneas (el revisor puede agregar ci:full)`,
    };
  }
  return { pipeline: 'light', reason: 'cambio menor' };
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [base, head] = process.argv.slice(2);
  const range = `${base}...${head}`;
  const files = git('diff', '--name-only', range).split('\n').filter(Boolean);
  const commits = git('log', '--format=%B%x00', `${base}..${head}`)
    .split('\0')
    .map((s) => s.trim())
    .filter(Boolean);
  const changedLines = git('diff', '--numstat', range)
    .split('\n')
    .filter(Boolean)
    .reduce((sum, line) => {
      const [added, removed] = line.split('\t');
      return sum + (Number(added) || 0) + (Number(removed) || 0);
    }, 0);
  const labels = JSON.parse(process.env.PR_LABELS || '[]');
  const result = classify({ files, commits, labels, changedLines });
  console.log(`Pipeline: ${result.pipeline} (${result.reason})`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `pipeline=${result.pipeline}\nreason=${result.reason}\n`);
  }
}
