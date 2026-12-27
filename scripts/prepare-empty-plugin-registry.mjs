import { writeFile } from "node:fs/promises";

const isPullRequestCheck = process.env.GITHUB_EVENT_NAME === "pull_request";
const isVercelPreview = process.env.VERCEL_ENV === "preview";

if (!isPullRequestCheck && !isVercelPreview) {
  console.log("Keeping the release-projected plugin registry.");
  process.exit(0);
}

await writeFile(
  "src/plugins/generated/plugin-registry.generated.ts",
  [
    'import type { FrontendPlugin } from "@/types/plugin";',
    "",
    "export const GENERATED_PLUGINS: FrontendPlugin[] = [];",
    "",
  ].join("\n"),
);

console.log("Prepared an empty plugin registry for preview verification.");
