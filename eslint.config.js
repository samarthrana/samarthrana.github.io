// Dependencies live in checks/, so resolve them from there.
import { createRequire } from 'node:module';

const require = createRequire(new URL('checks/package.json', import.meta.url));
const js = require('@eslint/js');
const globals = require('globals');

export default [
  { ignores: ['checks/node_modules/', 'samavesh-prototype/'] },
  js.configs.recommended,
  {
    languageOptions: { sourceType: 'module', globals: globals.browser },
    rules: { 'no-unused-vars': 'error' },
  },
  // The gates run in Node; their page.evaluate() callbacks run in the browser.
  { files: ['checks/**/*.mjs'], languageOptions: { globals: globals.node } },
];
