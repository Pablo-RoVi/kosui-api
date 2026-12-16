/** Conventional Commits (Docs/11-git-ci-cd.md §3). */
const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Mensajes en español: se permite mayúscula inicial y nombres propios.
    'subject-case': [0],
    'body-max-line-length': [1, 'always', 120],
  },
};

export default config;
