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
      // Build scripts, loaders and integrations run in Node
      "import/no-nodejs-modules": "off",
      // TypeScript reports an undefined name, and this rule does not know the
      // `Astro` global of a `.astro` file
      "eslint/no-undef": "off",

      // Not enforced yet: these report on code written before every category
      // was on. Each follow-up PR of this stack fixes a group and deletes its
      // lines, or moves a rule above with the reason it stays off.
      "eslint/arrow-body-style": "off",
      "eslint/capitalized-comments": "off",
      "eslint/class-methods-use-this": "off",
      "eslint/complexity": "off",
      "eslint/curly": "off",
      "eslint/func-names": "off",
      "eslint/func-style": "off",
      "eslint/id-length": "off",
      "eslint/init-declarations": "off",
      "eslint/logical-assignment-operators": "off",
      "eslint/max-params": "off",
      "eslint/max-statements": "off",
      "eslint/new-cap": "off",
      "eslint/no-bitwise": "off",
      "eslint/no-console": "off",
      "eslint/no-continue": "off",
      "eslint/no-duplicate-imports": "off",
      "eslint/no-empty-function": "off",
      "eslint/no-implicit-coercion": "off",
      "eslint/no-magic-numbers": "off",
      "eslint/no-nested-ternary": "off",
      "eslint/no-plusplus": "off",
      "eslint/no-script-url": "off",
      "eslint/no-template-curly-in-string": "off",
      "eslint/no-use-before-define": "off",
      "eslint/one-var": "off",
      "eslint/operator-assignment": "off",
      "eslint/prefer-destructuring": "off",
      "eslint/prefer-named-capture-group": "off",
      "eslint/prefer-object-spread": "off",
      "eslint/prefer-template": "off",
      "eslint/sort-imports": "off",
      "eslint/sort-keys": "off",
      "import/consistent-type-specifier-style": "off",
      "import/exports-last": "off",
      "import/group-exports": "off",
      "import/no-default-export": "off",
      "import/no-relative-parent-imports": "off",
      "import/unambiguous": "off",
      "promise/avoid-new": "off",
      "promise/catch-or-return": "off",
      "promise/param-names": "off",
      "promise/prefer-await-to-callbacks": "off",
      "promise/prefer-await-to-then": "off",
      "promise/prefer-catch": "off",
      "typescript/consistent-indexed-object-style": "off",
      "typescript/consistent-type-definitions": "off",
      "typescript/consistent-type-imports": "off",
      "typescript/explicit-function-return-type": "off",
      "typescript/explicit-member-accessibility": "off",
      "typescript/explicit-module-boundary-types": "off",
      "typescript/method-signature-style": "off",
      "typescript/no-empty-interface": "off",
      "typescript/no-empty-object-type": "off",
      "typescript/no-non-null-assertion": "off",
      "typescript/parameter-properties": "off",
      // Needs `allow` for DOM and third-party types, which cannot be made readonly
      "typescript/prefer-readonly-parameter-types": "off",
      // Needs an override for the memoised loaders: they hand every caller the
      // promise they cache, and an `async` wrapper would return a new one per call
      "typescript/promise-function-async": "off",
      "unicorn/catch-error-name": "off",
      "unicorn/consistent-existence-index-check": "off",
      "unicorn/custom-error-definition": "off",
      "unicorn/explicit-timer-delay": "off",
      "unicorn/import-style": "off",
      "unicorn/max-nested-calls": "off",
      "unicorn/no-array-for-each": "off",
      "unicorn/no-array-reduce": "off",
      "unicorn/no-await-expression-member": "off",
      "unicorn/no-nested-ternary": "off",
      "unicorn/no-process-exit": "off",
      "unicorn/no-unreadable-array-destructuring": "off",
      "unicorn/number-literal-case": "off",
      "unicorn/numeric-separators-style": "off",
      "unicorn/prefer-array-index-of": "off",
      "unicorn/prefer-export-from": "off",
      "unicorn/prefer-global-this": "off",
      "unicorn/prefer-modern-dom-apis": "off",
      "unicorn/prefer-module": "off",
      "unicorn/prefer-response-static-json": "off",
      "unicorn/prefer-spread": "off",
      "unicorn/prefer-string-raw": "off",
      "unicorn/relative-url-style": "off",
      "unicorn/text-encoding-identifier-case": "off",
      "vitest/consistent-test-it": "off",
      "vitest/max-expects": "off",
      "vitest/no-hooks": "off",
      "vitest/padding-around-all": "off",
      "vitest/padding-around-expect-groups": "off",
      "vitest/prefer-called-once": "off",
      "vitest/prefer-called-times": "off",
      "vitest/prefer-called-with": "off",
      "vitest/prefer-comparison-matcher": "off",
      "vitest/prefer-describe-function-title": "off",
      "vitest/prefer-expect-assertions": "off",
      "vitest/prefer-expect-resolves": "off",
      "vitest/prefer-expect-type-of": "off",
      "vitest/prefer-import-in-mock": "off",
      "vitest/prefer-lowercase-title": "off",
      "vitest/prefer-mock-promise-shorthand": "off",
      "vitest/prefer-mock-return-shorthand": "off",
      "vitest/prefer-strict-boolean-matchers": "off",
      "vitest/prefer-strict-equal": "off",
      "vitest/prefer-to-be": "off",
      "vitest/prefer-to-have-length": "off",
      "vitest/require-hook": "off",
      "vitest/require-test-timeout": "off",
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
    ],
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
});
