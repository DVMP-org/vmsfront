import type { StorybookConfig } from "@storybook/nextjs-vite";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const appRequire = createRequire(import.meta.url);
const nextRequire = createRequire(appRequire.resolve("next/package.json"));

const config: StorybookConfig = {
  stories: [
    "../src/**/*.mdx",
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)",
  ],
  addons: ["@storybook/addon-docs"],
  features: {
    controls: true,
    interactions: true,
  },
  framework: {
    name: "@storybook/nextjs-vite",
    options: {},
  },
  docs: {
    autodocs: "tag",
  },
  async viteFinal(config) {
    const storybookReactDom = fileURLToPath(
      new URL("../node_modules/react-dom/index.js", import.meta.url),
    );
    const styledJsxStyle = nextRequire.resolve("styled-jsx/style");
    const existingAlias = config.resolve?.alias;
    const aliases = Array.isArray(existingAlias)
      ? existingAlias
      : Object.entries(existingAlias ?? {}).map(([find, replacement]) => ({
          find,
          replacement,
        }));

    return {
      ...config,
      resolve: {
        ...config.resolve,
        alias: [
          { find: /^react-dom$/, replacement: storybookReactDom },
          ...aliases,
          { find: /^styled-jsx\/style$/, replacement: styledJsxStyle },
        ],
        dedupe: [...new Set([...(config.resolve?.dedupe ?? []), "react", "react-dom"])],
      },
    };
  },
};

export default config;
