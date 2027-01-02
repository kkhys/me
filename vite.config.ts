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
      // A factory mocks the part of a module its test touches, and
      // `vi.mock(import(...))` types it against the whole module
      "vitest/prefer-import-in-mock": "off",
      "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
      // Build scripts, loaders and integrations run in Node
      "import/no-nodejs-modules": "off",
      // TypeScript reports an undefined name, and this rule does not know the
      // `Astro` global of a `.astro` file
      "eslint/no-undef": "off",
      // oxfmt prints hex digits in lower case, and this rule asks for upper case
      "unicorn/number-literal-case": "off",
      // Its fix spreads a string, which `typescript/no-misused-spread` rejects
      "unicorn/prefer-spread": "off",
      // Keys stand in the order that reads best (a schema, a config), not in
      // the alphabet's
      "eslint/sort-keys": "off",
      // `x`, `y`, `i`, `a` and `b` are the names coordinates, indexes and
      // comparators go by
      "eslint/id-length": "off",
      // The default timeout of Vitest covers every test
      "vitest/require-test-timeout": "off",
      // The names inside the braces are sorted. The order of the import
      // statements is left alone: nothing fixes it automatically
      "eslint/sort-imports": ["error", { ignoreDeclarationSort: true, ignoreCase: true }],
      // An element past the first reads better as `list[2]` than as
      // `[, , third]`, which `unicorn/no-unreadable-array-destructuring` rejects
      "eslint/prefer-destructuring": ["error", { array: false, object: true }],
      // One declaration per statement: the default joins them into one
      "eslint/one-var": ["error", "never"],
      // A type-only import stands beside the value import of the same module,
      // the form `import/consistent-type-specifier-style` asks for
      "eslint/no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],

      // Not enforced yet: these report on code written before every category
      // was on. Each follow-up PR of this stack fixes a group and deletes its
      // lines, or moves a rule above with the reason it stays off.
      "eslint/capitalized-comments": "off",
      "eslint/class-methods-use-this": "off",
      "eslint/complexity": "off",
      "eslint/func-style": "off",
      "eslint/init-declarations": "off",
      "eslint/max-params": "off",
      "eslint/max-statements": "off",
      "eslint/new-cap": "off",
      "eslint/no-bitwise": "off",
      "eslint/no-console": "off",
      "eslint/no-continue": "off",
      "eslint/no-empty-function": "off",
      "eslint/no-magic-numbers": "off",
      "eslint/no-nested-ternary": "off",
      "eslint/no-plusplus": "off",
      "eslint/no-script-url": "off",
      "eslint/no-template-curly-in-string": "off",
      "eslint/no-use-before-define": "off",
      "eslint/prefer-named-capture-group": "off",
      "eslint/prefer-object-spread": "off",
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
      "vitest/no-hooks": "off",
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
    ],
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
  },
});
