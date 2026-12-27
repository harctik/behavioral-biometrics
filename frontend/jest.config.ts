import type { Config } from "jest";

const config: Config = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  clearMocks: true,
  // jose ships ES modules only, so it is compiled along with the sources.
  transform: {
    "^.+\\.[tj]sx?$": ["ts-jest", { tsconfig: { allowJs: true, jsx: "react-jsx", esModuleInterop: true } }],
  },
  transformIgnorePatterns: ["/node_modules/(?!jose/)"],
};

export default config;
