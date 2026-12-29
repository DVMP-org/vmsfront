import { access, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptDir, "../..");
const appRoot = resolve(projectRoot, "src/app");
const specRoot = resolve(scriptDir, "../specs");
const output = resolve(scriptDir, "../ROUTE_MANIFEST.md");
const checkOnly = process.argv.includes("--check");
const previousManifest = await readFile(output, "utf8").catch(() => "");
const existingCoverage = new Map(
  [
    ...previousManifest.matchAll(
      /^\| `([^`]+)` \| [^|]+ \| ([^|]+) \| ([^|]+) \|/gm,
    ),
  ].map(([, route, status, cases]) => [route, [status.trim(), cases.trim()]]),
);

async function findPages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) return findPages(path);
      return entry.name === "page.tsx" ? [path] : [];
    }),
  );
  return files.flat();
}

function routeFor(file) {
  const relativeRoute = relative(appRoot, dirname(file));
  const segments =
    relativeRoute === "." ? [] : relativeRoute.split(sep).filter(Boolean);
  const routeSegments = segments
    .filter((segment) => !/^\(.+\)$/.test(segment))
    .map((segment) => {
      const optionalCatchAll = segment.match(/^\[\[\.\.\.(.+)\]\]$/);
      if (optionalCatchAll) return `*${optionalCatchAll[1]}?`;
      const catchAll = segment.match(/^\[\.\.\.(.+)\]$/);
      if (catchAll) return `*${catchAll[1]}`;
      const dynamic = segment.match(/^\[(.+)\]$/);
      if (dynamic) return `:${dynamic[1]}`;
      return segment;
    });
  return `/${routeSegments.join("/")}${routeSegments.length ? "/" : ""}`;
}

function audienceFor(route) {
  if (route.startsWith("/admin/")) return "Site administration";
  if (route.startsWith("/staff/")) return "Site workforce";
  if (route.startsWith("/organization/")) return "Organization management";
  if (route.startsWith("/workspace/")) return "Party / Place";
  if (route.startsWith("/contractor/")) return "Contractor";
  if (route.startsWith("/auth/") || route.startsWith("/organizations/")) {
    return "Identity / onboarding";
  }
  if (route.startsWith("/platform/")) return "Platform";
  if (route.startsWith("/plugins/")) return "Plugin";
  return "Public / shared";
}

const pages = (await findPages(appRoot))
  .map((file) => ({ file, route: routeFor(file) }))
  .sort(
    (a, b) => a.route.localeCompare(b.route) || a.file.localeCompare(b.file),
  );

const rows = pages.map(({ file, route }) => {
  const source = relative(projectRoot, file).split(sep).join("/");
  const [status, cases] = existingCoverage.get(route) || ["Pending", "—"];
  return `| \`${route}\` | ${audienceFor(route)} | ${status} | ${cases} | \`${source}\` |`;
});

const contents = [
  "# Web route coverage manifest",
  "",
  "Generated from `src/app/**/page.tsx` by `node playwright/scripts/generate-route-manifest.mjs`.",
  "",
  "Every route stays `Pending` until a named Playwright case asserts the loaded page and its supported actions, states, facets and contextual panels. Link the test case in the Coverage column when its assertions pass. Dynamic parameters use `:name`; catch-all parameters use `*name`; optional catch-all parameters use `*name?`. This inventory does not claim workflow completion.",
  "",
  `Routes: **${pages.length}**`,
  "",
  "| Route | Audience | Coverage | Playwright case(s) | Source |",
  "| --- | --- | --- | --- | --- |",
  ...rows,
  "",
].join("\n");

const missingSpecs = [];
for (const name of new Set(
  [...contents.matchAll(/`([^`]+\.spec\.ts)`/g)].map((match) => match[1]),
)) {
  try {
    await access(resolve(specRoot, name));
  } catch {
    missingSpecs.push(name);
  }
}
if (missingSpecs.length) {
  console.error(
    `ROUTE_MANIFEST.md references missing Playwright specs: ${missingSpecs.sort().join(", ")}`,
  );
  process.exit(1);
}

if (checkOnly) {
  if (contents !== previousManifest) {
    console.error(
      "ROUTE_MANIFEST.md is out of date. Run node playwright/scripts/generate-route-manifest.mjs and commit the result.",
    );
    process.exit(1);
  }
  console.log(`ROUTE_MANIFEST.md matches ${pages.length} routes.`);
} else {
  await writeFile(output, contents);
  console.log(
    `Wrote ${pages.length} routes to ${relative(projectRoot, output)}`,
  );
}
