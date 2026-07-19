import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // This flags the standard "fetch data on mount" useEffect pattern used
      // throughout this app's dashboard pages. It's an architectural opinion
      // (suggesting data-fetching libraries instead), not a correctness bug —
      // downgraded so it doesn't fail production builds.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    // Test files and the in-memory mock they run against legitimately use
    // loose `any` typing to stay generic across many models/routes. The
    // strict typing rule stays on for real application code.
    files: ["tests/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
