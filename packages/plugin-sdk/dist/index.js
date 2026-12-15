let requestSequence = 0;
/** Create the SDK client used when a plugin executes behind the host MessagePort. */
export function createPluginApiClient(port, options = {}) {
    if (!port ||
        typeof port.postMessage !== "function" ||
        typeof port.addEventListener !== "function") {
        throw new TypeError("A host-provided MessagePort is required.");
    }
    const timeoutMs = options.timeoutMs ?? 15_000;
    const pending = new Map();
    const receive = (event) => {
        const message = event.data;
        if (message?.type !== "vms-plugin-widget:api-result" ||
            typeof message.requestId !== "string") {
            return;
        }
        const request = pending.get(message.requestId);
        if (!request)
            return;
        pending.delete(message.requestId);
        clearTimeout(request.timer);
        if (message.ok === false || message.error) {
            request.reject(Object.assign(new Error(message.error?.message || "Plugin API request failed."), { code: message.error?.code }));
        }
        else {
            request.resolve(message.result);
        }
    };
    port.addEventListener("message", receive);
    port.start?.();
    return Object.freeze({
        request(operation, request = {}) {
            if (typeof operation !== "string" || !operation.trim()) {
                return Promise.reject(new TypeError("A declared operation key is required."));
            }
            if (!request || typeof request !== "object" || Array.isArray(request)) {
                return Promise.reject(new TypeError("Operation request must be an object."));
            }
            if (Object.keys(request).some((key) => key !== "pathParameters" && key !== "body")) {
                return Promise.reject(new TypeError("Operation requests accept only pathParameters and body."));
            }
            const pathParameters = request.pathParameters ?? {};
            const body = request.body ?? {};
            if (!pathParameters ||
                typeof pathParameters !== "object" ||
                Array.isArray(pathParameters) ||
                Object.values(pathParameters).some((value) => typeof value !== "string")) {
                return Promise.reject(new TypeError("Path parameters must be string values."));
            }
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                return Promise.reject(new TypeError("Operation body must be an object."));
            }
            const requestId = `plugin-api-${++requestSequence}`;
            const message = {
                type: "vms-plugin-widget:api-request",
                requestId,
                operation,
                pathParameters,
                body,
            };
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    pending.delete(requestId);
                    reject(new Error("The host API request timed out."));
                }, timeoutMs);
                pending.set(requestId, {
                    resolve: (value) => resolve(value),
                    reject,
                    timer,
                });
                try {
                    port.postMessage(message);
                }
                catch (error) {
                    clearTimeout(timer);
                    pending.delete(requestId);
                    reject(error instanceof Error ? error : new Error("API request failed."));
                }
            });
        },
        close() {
            port.removeEventListener("message", receive);
            for (const request of pending.values()) {
                clearTimeout(request.timer);
                request.reject(new Error("The host API bridge was closed."));
            }
            pending.clear();
        },
    });
}
/** Typed widget identity helper for plugin manifest declarations. */
export function definePluginWidget(declaration) {
    return declaration;
}
//# sourceMappingURL=index.js.map