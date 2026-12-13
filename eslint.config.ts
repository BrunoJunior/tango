import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from 'eslint-config-prettier/flat'

// Layer rules (D135). A more specific block replaces the options of the same rule, hence the
// shared constants. No `import type` exception.
const PURE_DOMAIN_PATHS = ['vue', 'vue-router', 'dexie']
const PURE_DOMAIN_PATTERNS = [
  {
    regex: '(^|/)(application|infrastructure|ui)/',
    message: 'The domain depends on nothing outside it.',
  },
]

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['**/dist/**', '**/coverage/**']),

  ...pluginVue.configs['flat/recommended'],
  vueTsConfigs.strict,

  {
    ...pluginVitest.configs.recommended,
    files: ['{src,scripts}/**/*.spec.ts'],
  },

  {
    name: 'app/layers-domain',
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: PURE_DOMAIN_PATHS, patterns: PURE_DOMAIN_PATTERNS },
      ],
    },
  },
  {
    name: 'app/layers-domain-core',
    files: ['src/domain/{card,reference}/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: PURE_DOMAIN_PATHS,
          patterns: [
            ...PURE_DOMAIN_PATTERNS,
            {
              regex: '^(\\.\\./)+(domain/)?(session|backup|stats|settings|search)/',
              message: 'card/ and reference/ stay below the feature groups.',
            },
          ],
        },
      ],
    },
  },
  {
    name: 'app/layers-ui',
    files: ['src/ui/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['dexie'],
          patterns: [
            { regex: '(^|/)(domain|infrastructure)/', message: 'The UI calls application/ only.' },
          ],
        },
      ],
    },
  },

  skipFormatting,
)
