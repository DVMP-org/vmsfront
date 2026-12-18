/** Typed widget identity helper for plugin manifest declarations. */
export function definePluginWidget(declaration) {
    const span = declaration.grid_span;
    if (span !== undefined &&
        (typeof span !== "number" ||
            !Number.isInteger(span) ||
            (span !== 6 && span !== 12))) {
        throw new RangeError("Plugin widget grid_span must be 6 or 12.");
    }
    return declaration;
}
//# sourceMappingURL=index.js.map