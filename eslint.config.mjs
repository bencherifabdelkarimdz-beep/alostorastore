// إعداد ESLint (الصيغة المسطّحة). الهدف: اكتشاف أخطاء حقيقية دون إغراق بتحذيرات أسلوبية.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/**', 'tests/out/**', 'platform/vendor/**', '**/*.min.js'] },
  js.configs.recommended,
  {
    // كود المتصفح: المنصّة وصفحات المتجر
    files: ['platform/**/*.js', '*.js', '!eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.serviceworker, firebase: 'readonly', katex: 'readonly', renderMathInElement: 'readonly' },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', ignoreRestSiblings: true }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-undef': 'error',
    },
  },
  {
    // أدوات Node: السكربتات والاختبارات والخوادم المحلية
    files: ['scripts/**/*.{js,mjs}', 'tests/**/*.{js,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  },
];
