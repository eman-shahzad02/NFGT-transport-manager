// ESLint flat config (ESLint 10).
//
// Scope is deliberately narrow: this project uses ESLint for exactly one
// thing — catching Rules of Hooks violations, which `tsc` cannot see. A hook
// placed after an early `if (...) return` compiles cleanly and passes CI, then
// throws "Rendered more hooks than during the previous render" at runtime.
//
// Deliberately NOT enabled:
//   - react-hooks/exhaustive-deps — would flood the output on the existing
//     codebase (many intentional/partial dep arrays) and is not what we are
//     guarding against here.
//   - typescript-eslint type-aware rules — `tsc --noEmit` already owns those.
//
// The TypeScript parser is required for ESLint to read `.tsx` at all (type
// annotations are not valid JavaScript); `rules-of-hooks` is set to "error" so
// a violation fails the lint run rather than printing a warning.
const tsParser = require('@typescript-eslint/parser');
const reactHooks = require('eslint-plugin-react-hooks');

module.exports = [
  {
    ignores: ['node_modules/**', 'dist/**', '.expo/**', 'web-build/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
    },
  },
];