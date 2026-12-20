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
      // Các trang legacy hiện fetch dữ liệu trong useEffect.
      // Sẽ chuyển dần sang Server Component / use() ở backlog; tạm thời chỉ cảnh báo.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
