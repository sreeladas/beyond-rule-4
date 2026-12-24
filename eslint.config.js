import tseslint from 'typescript-eslint';

const allowImports = (folder, allowed) => ({
  files: [`src/${folder}/**/*.ts`],
  ignores: ['**/*.test.ts', '**/testInput.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^(?!\\./|${allowed.map((f) => `\\.\\./${f}/`).join('|') || '\\./'})`,
            message: `${folder}/ may only import from: ${[folder, ...allowed].join(', ')}`,
          },
        ],
      },
    ],
    'no-restricted-globals': [
      'error',
      { name: 'Date', message: 'Use a Month, and pass today in as input.' },
      'localStorage',
      'window',
      'document',
      'fetch',
    ],
  },
});

export default tseslint.config(
  tseslint.configs.recommended,
  allowImports('engine', []),
  allowImports('results', ['engine']),
);
