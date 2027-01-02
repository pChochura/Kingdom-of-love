// Only what is wrong, nothing about looks: the code has its own.
import js from '@eslint/js';
import globals from 'globals';
import { TEXTS } from './js/language/pl.js';

/** Every sentence that is put together with tx has to be known in Polish. Only numbers and signs need no translation. */
const known = {
  create: context => ({
    TaggedTemplateExpression({ tag, quasi }) {
      if (tag.name !== 'tx') return;
      const key = quasi.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join('');
      if (/\p{L}/u.test(key) && !Object.hasOwn(TEXTS, key)) context.report({ node: quasi, message: `Not in js/language/pl/: ${key}` });
    },
  }),
};
export default [
  { ignores: ['app', 'server', 'old'] },
  { linterOptions: { reportUnusedDisableDirectives: true } },
  {
    files: ['**/*.js', '**/*.mjs'],
    plugins: { polish: { rules: { known } } },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
    rules: { ...js.configs.recommended.rules, 'no-empty': ['error', { allowEmptyCatch: true }], 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }], 'polish/known': 'error' },
  },
  { files: ['sw.js'], languageOptions: { globals: globals.serviceworker } },
  { files: ['sim/**', 'tests/**', '*.config.js'], languageOptions: { globals: globals.nodeBuiltin } },
  { files: ['film/*.mjs'], languageOptions: { globals: globals.nodeBuiltin } }, { files: ['film/**'], languageOptions: { globals: { film: 'writable', tick: 'readonly' } } }, // film, tick: of the page, see film/set.mjs
  { files: ['tests/browser/**'], languageOptions: { globals: { door: 'readonly', calls: 'writable' } } }, // of the page, see page.mjs
];
