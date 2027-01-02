import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    ignorePatterns: [
      "**/*-content/**",
      "**/public/**",
      "**/.cache/**",
      "apps/trends/src/content/runs/**",
    ],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import", "promise", "jsx-a11y", "vitest"],
    // Every category is on, so a rule a later oxlint adds is enforced by
    // default. A rule is turned off only below, with the reason beside it.
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
      pedantic: "error",
      restriction: "error",
      style: "error",
      nursery: "error",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      // Arbitrary size/complexity metrics — conflict with Astro pages and large test files
      "eslint/max-lines-per-function": "off",
      "eslint/max-lines": "off",
      "import/max-dependencies": "off",
      // Side-effect imports (CSS, polyfills) are intentional
      "import/no-unassigned-import": "off",
      // Sequential awaits are intentional (ordered ops / pacing)
      "eslint/no-await-in-loop": "off",
      // Required args typed `T | undefined` must receive an explicit undefined
      "unicorn/no-useless-undefined": "off",
      "vite-plus/prefer-vite-plus-imports": "error",
      // A callback that ends a chain has nothing to return, and
      // `typescript/no-confusing-void-expression` rejects returning a void call
      "promise/always-return": ["error", { ignoreLastCallback: true }],

      // Bans of syntax the code is written in
      "oxc/no-async-await": "off",
      "oxc/no-optional-chaining": "off",
      "oxc/no-rest-spread-properties": "off",
      "eslint/no-ternary": "off",
      // Named exports are the convention here: these two ask for the opposite
      "import/no-named-export": "off",
      "import/prefer-default-export": "off",
      // `typescript/strict-boolean-expressions` asks for comparisons that name
      // `undefined` and `null`, and the DOM and JSON hand out `null`
      "eslint/no-undefined": "off",
      "unicorn/no-null": "off",
      // `void` marks a promise left unawaited on purpose, the form
      // `typescript/no-floating-promises` accepts
      "eslint/no-void": "off",
      // The opposite of `vitest/prefer-importing-vitest-globals`
      "vitest/no-importing-vitest-globals": "off",
      // The opposite of `vitest/prefer-strict-boolean-matchers`
      "vitest/prefer-to-be-falsy": "off",
      "vitest/prefer-to-be-truthy": "off",
      // The opposite of `vitest/prefer-called-once`
      "vitest/prefer-called-times": "off",
      // A describe block is titled with a string, which `vitest/valid-title`
      // checks
      "vitest/prefer-describe-function-title": "off",
      // `vi.mock(import(...))` holds every export a factory returns to its real
      // signature, overloads included, which a `vi.fn` stand-in does not meet
      "vitest/prefer-import-in-mock": "off",
      // Each of the seven `padding-around-*` rules it bundles is on
      "vitest/padding-around-all": "off",
      "vitest/consistent-test-it": ["error", { fn: "it" }],
      // Build scripts, loaders and integrations run in Node
      "import/no-nodejs-modules": "off",
      // TypeScript reports an undefined name, and this rule does not know the
      // `Astro` global of a `.astro` file
      "eslint/no-undef": "off",
      // oxfmt prints hex digits in lower case, and this rule asks for upper case
      "unicorn/number-literal-case": "off",
      // Keys stand in the order that reads best (a schema, a config), not in
      // the alphabet's
      "eslint/sort-keys": "off",
      // Every test runs under the timeout its Vitest config sets
      "vitest/require-test-timeout": "off",
      // `import/no-duplicates` reports the same import, and lets a type-only
      // import stand beside the value import of its module
      "eslint/no-duplicate-imports": "off",
      // The names inside the braces. The statements stay as written: sorting
      // them (oxfmt's `sortImports`) reorders the CSS the Astro pages emit
      "eslint/sort-imports": ["error", { ignoreDeclarationSort: true, ignoreCase: true }],
      // An export is declared where it is defined (`export const`), not
      // gathered in one statement at the end of the file
      "import/group-exports": "off",
      "import/exports-last": "off",
      // A comment may open with an identifier or a file name, which keeps its
      // case
      "eslint/capitalized-comments": "off",
      // Hooks are how the tests reset mocks and modules between cases
      "vitest/no-hooks": "off",
      // A `<script>` of a `.astro` file is a module even without an import
      "import/unambiguous": "off",
      // Packages have no path alias: a test reaches its module through `../`
      "import/no-relative-parent-imports": "off",
      // `continue` is the guard clause of a loop; without it the body nests
      "eslint/no-continue": "off",
      // A timer or an event becomes a promise through `new Promise`
      "promise/avoid-new": "off",
      // A memoised promise is built with `.then` so every caller gets the same
      // one, and a call left to run ends in `.catch`. The callbacks rule also
      // reports any parameter named `callback`
      "promise/prefer-await-to-callbacks": "off",
      "promise/prefer-await-to-then": "off",
      // One declaration per statement: the default joins them into one
      "eslint/one-var": ["error", "never"],

      // Not enforced yet: these report on code written before every category
      // was on. Each follow-up PR of this stack fixes a group and deletes its
      // lines, or moves a rule above with the reason it stays off.
      "eslint/class-methods-use-this": "off",
      "eslint/complexity": "off",
      "eslint/func-style": "off",
      // Needs `exceptions` for the names coordinates, indexes and comparators go
      // by, then the other one-letter names spelled out
      "eslint/id-length": "off",
      "eslint/init-declarations": "off",
      "eslint/max-params": "off",
      "eslint/max-statements": "off",
      "eslint/new-cap": "off",
      "eslint/no-bitwise": "off",
      "eslint/no-console": "off",
      "eslint/no-empty-function": "off",
      "eslint/no-magic-numbers": "off",
      "eslint/no-nested-ternary": "off",
      "eslint/no-plusplus": "off",
      "eslint/no-script-url": "off",
      "eslint/no-template-curly-in-string": "off",
      "eslint/no-use-before-define": "off",
      "eslint/prefer-named-capture-group": "off",
      "eslint/prefer-object-spread": "off",
      "import/no-default-export": "off",
      "promise/catch-or-return": "off",
      "promise/param-names": "off",
      "promise/prefer-catch": "off",
      "typescript/explicit-function-return-type": "off",
      "typescript/explicit-member-accessibility": "off",
      "typescript/explicit-module-boundary-types": "off",
      "typescript/no-empty-interface": "off",
      "typescript/no-empty-object-type": "off",
      "typescript/no-non-null-assertion": "off",
      "typescript/parameter-properties": "off",
      // Needs `allow` for DOM and third-party types, which cannot be made readonly
      "typescript/prefer-readonly-parameter-types": "off",
      // Needs an override for the memoised loaders: they hand every caller the
      // promise they cache, and an `async` wrapper would return a new one per call
      "typescript/promise-function-async": "off",
      "unicorn/custom-error-definition": "off",
      "unicorn/import-style": "off",
      "unicorn/max-nested-calls": "off",
      "unicorn/no-array-for-each": "off",
      "unicorn/no-array-reduce": "off",
      "unicorn/no-await-expression-member": "off",
      "unicorn/no-nested-ternary": "off",
      "unicorn/no-process-exit": "off",
      "unicorn/no-unreadable-array-destructuring": "off",
      "unicorn/prefer-array-index-of": "off",
      "unicorn/prefer-export-from": "off",
      "unicorn/prefer-global-this": "off",
      "unicorn/prefer-modern-dom-apis": "off",
      "unicorn/prefer-module": "off",
      "unicorn/prefer-response-static-json": "off",
      "vitest/max-expects": "off",
      "vitest/prefer-called-with": "off",
      "vitest/prefer-expect-assertions": "off",
      "vitest/require-hook": "off",
      "vitest/require-top-level-describe": "off",
    },
    ignorePatterns: [
      "**/*-content/**",
      "**/public/**",
      "**/.cache/**",
      "apps/trends/src/content/runs/**",
    ],
    overrides: [
      {
        // Playwright specs, which Vitest never collects
        files: ["apps/design/vrt/**"],
        rules: {
          "vitest/consistent-test-filename": "off",
        },
      },
      {
        // These split a string into code points with `Array.from`, the form
        // `typescript/no-misused-spread` asks for
        files: [
          "apps/trends/src/features/ask/utils/question.ts",
          "apps/trends/src/features/ask/utils/rank.ts",
        ],
        rules: {
          "unicorn/prefer-spread": "off",
        },
      },
    ],
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
});
