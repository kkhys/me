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
      // `../` is the way to a module where no alias resolves: in the packages,
      // in studio, and in the plugins `astro.config.ts` loads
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
      // `oxc/no-map-spread` asks for `Object.assign` inside a `.map` callback,
      // which this rule rejects
      "eslint/prefer-object-spread": "off",
      // TypeScript reports a read before the assignment. The rule would only add
      // `= undefined` to state that starts empty
      "eslint/init-declarations": "off",
      // It reports any top-level call, in every file. Tests get it back below
      "vitest/require-hook": "off",
      // One declaration per statement: the default joins them into one
      "eslint/one-var": ["error", "never"],

      // Coordinates, indexes and comparator arguments, the `t` that looks up a
      // UI string, an unused `_`, and type parameters keep their one letter
      "eslint/id-length": [
        "error",
        { exceptions: ["x", "y", "i", "j", "a", "b", "t", "_", "T", "P"], properties: "never" },
      ],
      // An Astro endpoint exports its handler as `GET`
      "eslint/new-cap": ["error", { capIsNewExceptions: ["GET"] }],
      // A build step or a client script reports a problem it survives
      "eslint/no-console": ["error", { allow: ["warn", "error"] }],
      // A callback passed straight to a call takes its type from the parameter
      "typescript/explicit-function-return-type": ["error", { allowExpressions: true }],
      // `node:path` is imported by name, like every other module
      "unicorn/import-style": [
        "error",
        { styles: { "node:path": { default: false, named: true } } },
      ],
      // Where an `expect` sits in a callback or a loop it can be skipped
      // unseen, so those tests state how many assertions run
      "vitest/prefer-expect-assertions": [
        "error",
        { onlyFunctionsWithExpectInCallback: true, onlyFunctionsWithExpectInLoop: true },
      ],

      // Not enforced yet. The size rules have no limit chosen for this repo
      "eslint/complexity": "off",
      "eslint/max-params": "off",
      "eslint/max-statements": "off",
      "eslint/no-magic-numbers": "off",
      "unicorn/max-nested-calls": "off",
      "vitest/max-expects": "off",
      // DOM and third-party types cannot be made readonly, so it needs an
      // `allow` list before it can run
      "typescript/prefer-readonly-parameter-types": "off",
      // `async` changes when a function throws and which promise it returns,
      // and the memoised loaders must return the promise they cache
      "typescript/promise-function-async": "off",
    },
    ignorePatterns: [
      "**/*-content/**",
      "**/public/**",
      "**/.cache/**",
      "apps/trends/src/content/runs/**",
    ],
    overrides: [
      {
        // The frontmatter of a page answers with a top-level `return`, and a
        // `<script>` is a module even without an import
        files: ["**/*.astro"],
        rules: { "unicorn/prefer-module": "off", "import/unambiguous": "off" },
      },
      {
        // `is:inline` scripts are shipped as written: JavaScript has no place
        // for a return type
        files: [
          "apps/trends/src/components/seen-filter.astro",
          "apps/design/src/components/theme-init.astro",
        ],
        rules: { "typescript/explicit-function-return-type": "off" },
      },
      {
        // Astro, Vite, Vitest and Playwright read the default export
        files: ["**/*.config.ts"],
        rules: { "import/no-default-export": "off" },
      },
      {
        // Command-line programs: they print their output and end with a code
        files: ["**/scripts/**"],
        rules: { "eslint/no-console": "off", "unicorn/no-process-exit": "off" },
      },
      {
        // The release CLI and the local studio server log to the terminal
        files: ["packages/release/src/index.ts", "apps/studio/src/server.ts"],
        rules: { "eslint/no-console": "off" },
      },
      {
        // A seeded generator, and the test of a mouse button in `event.buttons`
        files: [
          "apps/me/src/features/blog/utils/rings.ts",
          "apps/me/src/features/notes/components/note-images.astro",
          "apps/me/src/components/ui/image/image-zoom.astro",
        ],
        rules: { "eslint/no-bitwise": "off" },
      },
      {
        // A test types the module it loads per case by `typeof import()`, and
        // may feed the code a `javascript:` URL it must refuse
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
          "vitest/require-hook": "error",
          "typescript/consistent-type-imports": ["error", { disallowTypeAnnotations: false }],
          "eslint/no-script-url": "off",
        },
      },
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
