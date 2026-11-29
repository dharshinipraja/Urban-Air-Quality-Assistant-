module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  ignorePatterns: ['dist/', 'node_modules/'],
  extends: ['eslint:recommended', 'prettier'],
  overrides: [
    {
      files: ['**/*.ts', '**/*.tsx'],
      parser: '@typescript-eslint/parser',
      plugins: ['@typescript-eslint'],
      extends: ['plugin:@typescript-eslint/recommended', 'prettier'],
    },
  ],
};
