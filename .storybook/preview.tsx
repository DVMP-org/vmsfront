import type { Preview } from "@storybook/nextjs-vite";
import "@fontsource-variable/inter";
import "@dvmp-org/ui/tokens.css";
import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: "centered",
    options: {
      storySort: {
        order: ["Introduction", "Foundations", "Atoms", "Patterns", "Feedback"],
      },
    },
  },
  globalTypes: {
    density: {
      description: "Control density from the VMS token system",
      defaultValue: "comfortable",
      toolbar: {
        title: "Density",
        icon: "browser",
        items: [
          { value: "comfortable", title: "Comfortable" },
          { value: "compact", title: "Compact" },
        ],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, context) => (
      <div
        data-vms-theme="light"
        data-vms-density={context.globals.density === "compact" ? "compact" : undefined}
        style={{
          minHeight: 96,
          minWidth: 288,
          background: "var(--vms-canvas)",
          padding: 24,
          fontFamily: "var(--vms-font-interface)",
          color: "var(--vms-ink)",
        }}
      >
        <Story />
      </div>
    ),
  ],
};

export default preview;
