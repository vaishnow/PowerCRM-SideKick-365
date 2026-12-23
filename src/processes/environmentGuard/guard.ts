import { PROJECT_PREFIX } from "~utils/global/var";

export const BLOCKED_LOG_EVENT = `${PROJECT_PREFIX}guardblocked`;

export type BlockedRequest = {
    timestamp: number;
    method: string;
    url: string;
};

const WRITE_METHODS = ["POST", "PATCH", "PUT", "DELETE"];
const LOG_LIMIT = 50;

// On window, not module scope: each tool is its own content-script bundle, so module state is
// not shared between the main panel's root and the tool's root. They do share one window.
const LOG_KEY = `${PROJECT_PREFIX}guardBlockedLog`;

export function getBlockedLog(): BlockedRequest[] {
    const host = window as any;
    if (!host[LOG_KEY]) host[LOG_KEY] = [];
    return host[LOG_KEY];
}

function record(method: string, url: string) {
    const log = getBlockedLog();
    log.unshift({ timestamp: Date.now(), method: method, url: url });
    log.length = Math.min(log.length, LOG_LIMIT);
    window.dispatchEvent(new CustomEvent(BLOCKED_LOG_EVENT, { detail: { count: log.length } }));
}

/** Matches the declarativeNetRequest rule pair: writes to this org's Web API, $batch excluded. */
function isGuardedWrite(clientUrl: string, method: string, url: string) {
    if (!WRITE_METHODS.includes(method.toUpperCase())) return false;

    const absolute = new URL(url, window.location.origin).href;
    return absolute.startsWith(`${clientUrl}/api/data/`) && !absolute.includes("$batch");
}

/**
 * Observes write attempts and reports the ones that fail. declarativeNetRequest does the actual
 * blocking; this only watches, because getMatchedRules needs activeTab we do not have in-page.
 * A real network outage on a write looks identical here, hence "blocked or failed" in the UI.
 */
export function installRequestObserver(clientUrl: string, onBlocked: () => void) {
    const originalFetch = window.fetch;
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    const report = (method: string, url: string) => {
        try {
            record(method, url);
            onBlocked();
        } catch {
            // Never let reporting break the page's own request handling.
        }
    };

    window.fetch = function (this: unknown, ...args: Parameters<typeof fetch>) {
        let method = "GET";
        let url = "";
        try {
            const [input, init] = args;
            url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            method = init?.method ?? (input instanceof Request ? input.method : "GET");
        } catch {
            return originalFetch.apply(this as typeof globalThis, args);
        }

        return originalFetch.apply(this as typeof globalThis, args).catch((error: unknown) => {
            if (isGuardedWrite(clientUrl, method, url)) report(method, url);
            throw error;
        });
    } as typeof fetch;

    const pending = new WeakMap<XMLHttpRequest, { method: string; url: string }>();

    XMLHttpRequest.prototype.open = function (method: string, url: string, ...rest: any[]) {
        try {
            pending.set(this, { method: method, url: url });
        } catch {
            // ignore
        }
        return (originalOpen as any).call(this, method, url, ...rest);
    } as typeof XMLHttpRequest.prototype.open;

    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, ...args: any[]) {
        try {
            const info = pending.get(this);
            if (info) {
                this.addEventListener("error", () => {
                    if (isGuardedWrite(clientUrl, info.method, info.url)) report(info.method, info.url);
                });
            }
        } catch {
            // ignore
        }
        return (originalSend as any).apply(this, args);
    } as typeof XMLHttpRequest.prototype.send;

    return () => {
        window.fetch = originalFetch;
        XMLHttpRequest.prototype.open = originalOpen;
        XMLHttpRequest.prototype.send = originalSend;
    };
}

/** Refuses every save on the current form, including the auto-save D365 fires on navigate. */
export function installSaveBlock() {
    let attachedPageId: string | undefined;
    let attachedEntity: any;

    const handler = (executionContext: any) => {
        executionContext?.getEventArgs?.()?.preventDefault?.();
    };

    const attach = () => {
        try {
            const xrm = Xrm as any;
            const pageId = xrm?._pageId;
            const entity = xrm?.Page?.data?.entity;
            if (!entity || pageId === attachedPageId) return;

            attachedEntity?.removeOnSave?.(handler);
            entity.addOnSave(handler);
            attachedEntity = entity;
            attachedPageId = pageId;
        } catch {
            // Form not ready yet; the next tick retries.
        }
    };

    attach();
    // xrmupdated never fires (useXrmUpdated never subscribes), so poll _pageId like the form hooks do.
    const interval = setInterval(attach, 1500);

    return () => {
        clearInterval(interval);
        try {
            attachedEntity?.removeOnSave?.(handler);
        } catch {
            // ignore
        }
    };
}
