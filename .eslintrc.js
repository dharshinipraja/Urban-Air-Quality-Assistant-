module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  ignorePatterns: ['**/*.ts', '**/*.tsx', 'dist/', 'node_modules/'],
  extends: ['eslint:recommended', 'prettier'],
};
