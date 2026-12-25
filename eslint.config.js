import tseslint from 'typescript-eslint';

const allowImports = (
  folder,
  allowed,
  { packages = [], globals = [] } = {},
) => ({
  files: [`src/${folder}/**/*.ts`],
  ignores: ['**/*.test.ts', '**/testInput.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^(?!${['\\./', ...allowed.map((f) => `\\.\\./${f}/`), ...packages.map((p) => `${p}$`)].join('|')})`,
            message: `${folder}/ may only import from: ${[folder, ...allowed, ...packages.map((p) => `the ${p} package`)].join(', ')}`,
          },
        ],
      },
    ],
    'no-restricted-globals': [
      'error',
      { name: 'Date', message: 'Use a Month, and pass today in as input.' },
      ...['localStorage', 'window', 'document', 'fetch'].filter(
        (name) => !globals.includes(name),
      ),
    ],
  },
});

export default tseslint.config(
  tseslint.configs.recommended,
  allowImports('engine', []),
  allowImports('results', ['engine']),
  allowImports('ynab', [], {
    packages: ['ynab'],
    globals: ['window', 'document'],
  }),
  allowImports('storage', ['engine'], {
    packages: ['zod'],
    globals: ['localStorage'],
  }),
  allowImports('plan', ['engine', 'ynab', 'storage']),
);
