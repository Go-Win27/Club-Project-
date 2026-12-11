import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Legitimate for data fetch / sheet reset / route sync; React Compiler rule is too strict here.
      "react-hooks/set-state-in-effect": "off",
      // External / user-upload URLs often aren't next/image-friendly.
      "@next/next/no-img-element": "off",
    },
  },
]);

export default eslintConfig;
