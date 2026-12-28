// The kit's lint: TypeScript's and Angular's recommended rules, the template accessibility rules, and the kit's own house rules.
import js from '@eslint/js';
import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';

/** `standalone: true` is the default and is never written. */
const NO_STANDALONE_TRUE = {
  selector: "Decorator Property[key.name='standalone'][value.value=true]",
  message: 'Standalone is the default; do not write standalone: true.',
};

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'node_modules/',
      '.angular/',
      'coverage/',
      'out-tsc/',
      'test-results/',
      'playwright-report/',
      'consumer/',
      'goldens/',
      '**/sources.generated.ts',
    ],
  },
  {
    files: ['**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } },
  },
  {
    // The lane's page scripts run in the browser; the specs around them in Node.
    files: ['e2e/**/*.mjs'],
    languageOptions: {
      globals: {
        document: 'readonly',
        window: 'readonly',
        CSSTransition: 'readonly',
        CustomEvent: 'readonly',
        getComputedStyle: 'readonly',
        localStorage: 'readonly',
        requestAnimationFrame: 'readonly',
        Buffer: 'readonly',
      },
    },
  },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      'no-restricted-syntax': ['error', NO_STANDALONE_TRUE],
      '@angular-eslint/component-max-inline-declarations': ['error', { template: 0, styles: 0, animations: 0 }],
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-signals': ['error', { preferReadonlySignalProperties: true }],
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/no-output-native': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['projects/ui-kit/**/*.ts'],
    ignores: ['projects/ui-kit/examples/src/components/**'],
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'nas', style: 'kebab-case' }],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'nas', style: 'camelCase' }],
    },
  },
  {
    // A part inside a table is a component on the page's own table element (`th[nasColumnSort]`, `tbody[nasTableState]`), never an
    // element of its own: a browser moves an unknown element out of a table it parses, so a server-rendered page would not hydrate.
    files: [
      'projects/ui-kit/table/sort/src/column-sort.ts',
      'projects/ui-kit/table/state/src/table-state.ts',
      'projects/ui-kit/table/virtual-rows/src/virtual-rows.ts',
    ],
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'attribute', prefix: 'nas', style: 'camelCase' }],
    },
  },
  {
    files: ['**/*.spec.ts', 'projects/ui-kit/test-support/**', 'e2e/**'],
    rules: {
      '@angular-eslint/component-max-inline-declarations': 'off',
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/directive-selector': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@angular-eslint/prefer-inject': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {
      '@angular-eslint/template/button-has-type': 'error',
      '@angular-eslint/template/no-inline-styles': ['error', { allowBindToStyle: true }],
      '@angular-eslint/template/prefer-control-flow': 'error',
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
    },
  },
  {
    // A spec's host templates are fixtures: a clickable box stands in for whatever a host draws.
    files: ['**/*.spec.ts/*.html'],
    rules: {
      '@angular-eslint/template/click-events-have-key-events': 'off',
      '@angular-eslint/template/interactive-supports-focus': 'off',
      '@angular-eslint/template/role-has-required-aria': 'off',
      '@angular-eslint/template/label-has-associated-control': 'off',
    },
  },
);
