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
      "eslint/complexity": ["error", { max: 10 }],
      "eslint/max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
      "eslint/max-lines-per-function": [
        "error",
        { max: 60, skipBlankLines: true, skipComments: true },
      ],
      "eslint/max-params": ["error", { max: 4 }],
      "eslint/max-statements": ["error", { max: 20 }],
      "import/max-dependencies": ["error", { max: 15 }],
      "unicorn/max-nested-calls": ["error", { max: 3 }],
      "vitest/max-expects": ["error", { max: 10 }],
      "eslint/no-magic-numbers": [
        "error",
        {
          ignore: [-1, 0, 1, 2, 100],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          ignoreClassFieldInitialValues: true,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
        },
      ],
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

      // DOM and third-party types are not readonly, so nearly every signature
      // would need an entry in its `allow` list
      "typescript/prefer-readonly-parameter-types": "off",

      // `typescript/require-await` makes the same check with types, and lets a
      // function pass that returns a promise without awaiting it
      "eslint/require-await": "off",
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
        // Astro, Vite, Vitest and Playwright read the default export. A content
        // schema is a chain of nested zod calls
        files: ["**/*.config.ts"],
        rules: { "import/no-default-export": "off", "unicorn/max-nested-calls": "off" },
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
        // may feed the code a `javascript:` URL it must refuse. A `describe`
        // callback holds a whole suite, and expected values are bare numbers
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
          "vitest/require-hook": "error",
          "typescript/consistent-type-imports": ["error", { disallowTypeAnnotations: false }],
          "eslint/no-script-url": "off",
          "eslint/max-lines-per-function": "off",
          "eslint/no-magic-numbers": "off",
          "typescript/promise-function-async": "off",
        },
      },
      {
        // Cited line numbers, and tables of numbers, where a name per element
        // would say less than the table does: image widths and sizes, ratios,
        // weather codes, field weights, colour-space coefficients, file
        // signatures, the geometry of two drawings. In a pattern, `[[]` and
        // `[]]` spell the brackets of a route's file name
        files: [
          "apps/design/src/data/accessibility.ts",
          "apps/design/src/data/conventions.ts",
          "apps/design/src/utils/color.ts",
          "apps/lgtm/src/pages/[[]id[]]-[[]size[]].[[]format[]].ts",
          "apps/me/src/components/ui/image/image.astro",
          "apps/me/src/features/art/config/image-widths.ts",
          "apps/me/src/features/blog/utils/rings.ts",
          "apps/me/src/features/home/config/tile.ts",
          "apps/me/src/features/home/utils/image.ts",
          "apps/me/src/features/home/utils/tokyo.ts",
          "apps/me/src/features/notes/config/image-widths.ts",
          "apps/me/src/features/pages/components/not-found-art.astro",
          "apps/me/src/features/pages/lib/not-found-art.ts",
          "apps/me/src/features/photos/config/image-widths.ts",
          "apps/trends/src/features/ask/utils/rank.ts",
          "packages/ui/src/image-signature.ts",
        ],
        rules: { "eslint/no-magic-numbers": "off" },
      },
      {
        // Over the limit when it was set. Nothing is added to these lists: a
        // file leaves one when it is brought under the limit
        files: [
          "apps/design/src/utils/color.ts",
          "apps/lgtm/scripts/convert-videos.ts",
          "apps/me/scripts/refresh-notes-link-metadata.ts",
          "apps/me/scripts/render-mermaid.ts",
          "apps/me/src/components/ui/image/image-zoom.astro",
          "apps/me/src/features/notes/loaders/note-loader.ts",
          "apps/me/src/lib/loaders/zenn.ts",
          "apps/me/src/lib/rehype-mermaid-cached.ts",
          "apps/me/src/pages/_things.astro",
          "apps/me/src/pages/art/index.astro",
          "apps/me/src/pages/blog/graph.astro",
          "apps/studio/src/client.ts",
          "apps/studio/src/note-format.ts",
          "apps/studio/src/note-store.ts",
          "apps/trends/src/features/ask/client.ts",
          "apps/trends/src/features/ask/retrieval.ts",
          "apps/trends/src/features/ask/utils/context.ts",
          "apps/trends/src/features/ask/utils/digest.ts",
          "packages/search/src/excerpt.ts",
          "packages/search/src/runner.ts",
          "packages/ui/src/budoux.ts",
        ],
        rules: { "eslint/complexity": "off" },
      },
      {
        // Over the limit of `eslint/max-statements`
        files: [
          "apps/lgtm/scripts/convert-videos.ts",
          "apps/me/scripts/create-entry.ts",
          "apps/me/scripts/render-mermaid.ts",
          "apps/me/src/__tests__/lib/api/metadata.test.ts",
          "apps/me/src/__tests__/lib/api/youtube.test.ts",
          "apps/me/src/__tests__/utils/extract-description.test.ts",
          "apps/me/src/components/ui/image/image-zoom.astro",
          "apps/me/src/features/blog/utils/rings.ts",
          "apps/me/src/features/notes/components/note-images.astro",
          "apps/me/src/features/notes/components/search-dialog.astro",
          "apps/me/src/features/notes/loaders/note-loader.ts",
          "apps/me/src/features/pages/components/not-found-art.astro",
          "apps/me/src/lib/loaders/zenn.ts",
          "apps/me/src/lib/rehype-mermaid-cached.ts",
          "apps/me/src/pages/blog/graph.astro",
          "apps/me/src/utils/extract-description.ts",
          "apps/studio/src/client.ts",
          "apps/studio/src/server.ts",
          "apps/trends/src/features/ask/client.ts",
          "apps/trends/src/features/ask/mount.ts",
          "apps/trends/src/features/ask/retrieval.ts",
          "apps/trends/src/features/ask/utils/context.ts",
          "packages/release/src/index.ts",
          "packages/search/src/dialog-setup.ts",
          "packages/search/src/excerpt.ts",
          "packages/search/src/runner.ts",
          "packages/ui/src/infinite-scroll.ts",
        ],
        rules: { "eslint/max-statements": "off" },
      },
      {
        // Over the limit of `eslint/max-lines-per-function`
        files: [
          "apps/me/scripts/render-mermaid.ts",
          "apps/me/src/components/ui/image/image-zoom.astro",
          "apps/me/src/features/blog/utils/rings.ts",
          "apps/me/src/features/notes/components/note-images.astro",
          "apps/me/src/features/pages/components/not-found-art.astro",
          "apps/me/src/lib/rehype-mermaid-cached.ts",
          "apps/me/src/pages/blog/graph.astro",
          "apps/studio/src/client.ts",
          "apps/trends/src/features/ask/client.ts",
          "apps/trends/src/features/ask/mount.ts",
          "apps/trends/src/features/ask/retrieval.ts",
          "packages/release/src/index.ts",
          "packages/search/src/dialog-setup.ts",
          "packages/search/src/runner.ts",
          "packages/ui/src/infinite-scroll.ts",
        ],
        rules: { "eslint/max-lines-per-function": "off" },
      },
      {
        // Over the limit of `eslint/max-lines`
        files: [
          "apps/design/src/data/accessibility.ts",
          "apps/design/src/data/conventions.ts",
          "apps/me/src/__tests__/features/notes/utils/note.test.ts",
          "apps/me/src/__tests__/lib/api/metadata.test.ts",
          "apps/me/src/components/ui/image/image-zoom.astro",
          "packages/search/src/__tests__/runner.test.ts",
        ],
        rules: { "eslint/max-lines": "off" },
      },
      {
        // Over the limit of `eslint/max-params`
        files: ["apps/me/src/features/art/utils/caption.ts"],
        rules: { "eslint/max-params": "off" },
      },
      {
        // Over the limit of `unicorn/max-nested-calls`
        files: [
          "apps/lgtm/src/__tests__/pages/api-ids.test.ts",
          "apps/me/src/__tests__/features/notes/lib/link-metadata-cache.test.ts",
          "apps/me/src/__tests__/lib/api/youtube.test.ts",
          "apps/me/src/__tests__/lib/loaders/zenn.test.ts",
          "apps/me/src/__tests__/lib/rehype-priority-image.test.ts",
          "apps/me/src/lib/api/github.ts",
          "apps/me/src/pages/blog/graph.svg.ts",
          "apps/trends/src/__tests__/features/ask/client.test.ts",
          "packages/search/src/__tests__/runner.test.ts",
          "packages/ui/src/__tests__/remote-image-store.test.ts",
        ],
        rules: { "unicorn/max-nested-calls": "off" },
      },
      {
        // Over the limit of `import/max-dependencies`
        files: [
          "apps/lgtm/src/pages/[[]...page[]].astro",
          "apps/me/astro.config.ts",
          "apps/me/src/layouts/blog-layout.astro",
          "apps/me/src/pages/blog/posts/[[]id[]].astro",
          "apps/me/src/pages/index.astro",
        ],
        rules: { "import/max-dependencies": "off" },
      },
      {
        // Each hands every caller the promise it caches. An `async` wrapper
        // would return a new one per call
        files: [
          "apps/me/src/features/notes/utils/user.ts",
          "apps/me/src/lib/api/cache.ts",
          "apps/trends/src/features/ask/client.ts",
          "apps/trends/src/features/ask/retrieval.ts",
          "packages/search/src/loader.ts",
          "packages/ui/src/blur-placeholder.ts",
        ],
        rules: { "typescript/promise-function-async": "off" },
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
