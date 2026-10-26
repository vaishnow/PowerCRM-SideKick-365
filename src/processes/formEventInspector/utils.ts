import { debugError, formatId, waitForElmList } from "../../utils/global/common";

const separationOfUrlAndFileName = "webresources/";

const eventLabels: { [name: string]: string } = {
    onload: "OnLoad",
    onsave: "OnSave",
    onchange: "OnChange",
    tabstatechange: "TabStateChange"
};

export type FormHandler = {
    functionName: string;
    libraryName: string;
    enabled: boolean;
    passExecutionContext: boolean;
};

export type FormEventGroup = {
    key: string;
    label: string;
    handlers: FormHandler[];
};

export type ParsedFormXml = {
    libraries: string[];
    events: FormEventGroup[];
};

export function parseFormXml(formxml: string): ParsedFormXml {
    const doc = new DOMParser().parseFromString(formxml, "text/xml");

    // parseFromString reports malformed XML as a <parsererror> node instead of throwing.
    const parserError = doc.querySelector("parsererror");
    if (parserError) {
        debugError("parseFormXml", parserError.textContent);
        return { libraries: [], events: [] };
    }

    // Flat query: onchange/tabstatechange events are nested under tabs and cells, not only at the root.
    const events = Array.from(doc.querySelectorAll("event"))
        .map<FormEventGroup>((event) => {
            const name = event.getAttribute("name") ?? "";
            // A control-scoped event (setAdditionalParams, PreSearch) sits under the <cell>, as a sibling of
            // the <control> that owns it, so closest("control") never matches - go via the cell.
            const scope =
                event.getAttribute("attribute") ??
                event.closest("cell")?.querySelector("control")?.getAttribute("id") ??
                event.closest("tab")?.getAttribute("name") ??
                "";
            const label = eventLabels[name] ?? name;

            return {
                key: scope ? `${name}:${scope}` : name,
                label: scope ? `${label} - ${scope}` : label,
                handlers: Array.from(event.querySelectorAll("Handler")).map<FormHandler>((handler) => ({
                    functionName: handler.getAttribute("functionName") ?? "",
                    libraryName: handler.getAttribute("libraryName") ?? "",
                    enabled: handler.getAttribute("enabled") !== "false",
                    passExecutionContext: handler.getAttribute("passExecutionContext") === "true"
                }))
            };
        })
        .filter((event) => event.handlers.length > 0);

    // Handlers can cite a library that <formLibraries> omits (system libraries do this), so union the two.
    const declaredLibraries = Array.from(doc.querySelectorAll("formLibraries > Library")).map(
        (library) => library.getAttribute("name") ?? ""
    );
    const referencedLibraries = events
        .flatMap((event) => event.handlers.map((handler) => handler.libraryName))
        .filter((library) => library && !declaredLibraries.includes(library));

    return { libraries: Array.from(new Set([...declaredLibraries, ...referencedLibraries])), events };
}

/**
 * Version of the form definition the client actually loaded, read from the UCI store.
 * Comparable to systemform.versionnumber: they diverge when the form is published while the tab stays open.
 * Private API, so a missing path just means no staleness check rather than a broken panel.
 */
export function getLoadedFormVersion(formId: string): number | null {
    try {
        const store = (Xrm.Page.ui as any)?._clientApiExecutor?._store;
        const form = store?.getState()?.metadata?.forms?.[formatId(formId).toLowerCase()];
        return typeof form?.VersionNumber === "number" ? form.VersionNumber : null;
    } catch (e) {
        debugError("getLoadedFormVersion", e);
        return null;
    }
}

export async function getLoadedLibraries(): Promise<string[]> {
    const frames = await waitForElmList<HTMLIFrameElement>(
        '[id^="ClientApiFrame"]:not([id*="crm_header_global"]):not([id*="id"])'
    );
    if (!frames) return [];

    const clientUrl = Xrm.Utility.getGlobalContext().getClientUrl();

    const libraryNames = Array.from(frames).flatMap((frame) =>
        frame.contentWindow
            ? Array.from(frame.contentWindow.document.querySelectorAll("script"))
                  .filter(
                      (script) =>
                          script.src.startsWith(clientUrl) && script.src.includes(separationOfUrlAndFileName)
                  )
                  .map((script) =>
                      script.src.substring(
                          script.src.search(separationOfUrlAndFileName) + separationOfUrlAndFileName.length
                      )
                  )
            : []
    );

    return Array.from(new Set(libraryNames));
}
