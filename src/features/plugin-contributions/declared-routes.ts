export function routeSupportsDomain(
  domains: string[] | undefined,
  domain: string | null | undefined,
): boolean {
  return (
    !domains?.length || (typeof domain === "string" && domains.includes(domain))
  );
}

export function matchPluginRoutePath(
  pathname: string,
  pluginSlug: string,
  declaredPath: string,
): Record<string, string> | null {
  if (
    !declaredPath.startsWith("/") ||
    declaredPath.includes("?") ||
    declaredPath.includes("#")
  )
    return null;
  const prefix = `/plugins/${encodeURIComponent(pluginSlug)}`;
  if (!pathname.startsWith(`${prefix}/`) && pathname !== prefix) return null;
  const contributionPath = pathname.slice(prefix.length) || "/";
  const names: string[] = [];
  const expression = declaredPath
    .split("/")
    .map((segment) => {
      if (segment.startsWith(":")) {
        names.push(segment.slice(1));
        return "([^/]+)";
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  const match = contributionPath.match(new RegExp(`^${expression}/?$`));
  if (!match) return null;
  try {
    return Object.fromEntries(
      names.map((name, index) => [name, decodeURIComponent(match[index + 1])]),
    );
  } catch {
    return null;
  }
}
