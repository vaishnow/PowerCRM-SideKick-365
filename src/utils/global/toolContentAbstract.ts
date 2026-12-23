import type { PlasmoCSConfig, PlasmoCSUIJSXContainer, PlasmoRender } from "plasmo";
import { createElement } from "react";
import { createRoot } from "react-dom/client";

import ToolRoot from "../components/ToolRoot";
import type { ProcessButton } from "./.processClass";

type ProcessButtonConstructor<T extends ProcessButton> = {
    new (): T;
    prefixId: string;
    id: string;
};

export function buildGetRootContainer<T extends ProcessButton>(toolClass: ProcessButtonConstructor<T>) {
    const toolId = `#${toolClass.prefixId}${toolClass.id}`;
    const instance = new toolClass();
    const instanceProcess = instance.getProcess();

    const roots = new Map<string, ReturnType<typeof createRoot>>();
    let mountedIn: Element | null = null;

    function mountIfNeeded(container: Element) {
        if (roots.has(toolId)) return;

        const root = createRoot(container);
        root.render(createElement(ToolRoot, null, instanceProcess));
        roots.set(toolId, root);
    }

    function unmountIfNeeded() {
        const root = roots.get(toolId);
        if (root) {
            root.unmount();
            roots.delete(toolId);
        }
    }

    const getRootContainer = () =>
        new Promise(() => {
            setInterval(() => {
                const rootContainer = document.querySelector(toolId);
                // a tool closed and reopened between two ticks has a new container
                if (rootContainer !== mountedIn) {
                    unmountIfNeeded();
                    mountedIn = rootContainer;
                }
                if (rootContainer) {
                    mountIfNeeded(rootContainer);
                }
            }, 137);
        });

    return getRootContainer;
}
