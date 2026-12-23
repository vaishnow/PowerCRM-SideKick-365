import { useEffect, useState } from "react";

import { debugLog, formatId } from "../../global/common";

export type ComponentLayer = {
    msdyn_componentlayerid: string;
    msdyn_order: number;
    msdyn_solutionname: string;
    msdyn_publishername: string;
    msdyn_overwritetime: string | null;
    msdyn_solutioncomponentname: string;
    msdyn_componentjson: string;
    msdyn_changes: string;
};

const SELECT =
    "msdyn_componentlayerid,msdyn_order,msdyn_solutionname,msdyn_publishername,msdyn_overwritetime,msdyn_solutioncomponentname,msdyn_componentjson,msdyn_changes";

/**
 * msdyn_componentlayer is a virtual table: a retrieve is rejected unless it filters on both the
 * component id and the solution component name. Sorted here, top layer first, rather than with
 * $orderby, which the virtual provider is not guaranteed to honour.
 */
export function RetrieveComponentLayers(
    componentName: string,
    componentId: string | null | undefined
): [ComponentLayer[], boolean, string | null] {
    const [data, setData] = useState<ComponentLayer[]>([]);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        debugLog("RetrieveComponentLayers");
        setData([]);
        setError(null);
        if (!componentName || !componentId) {
            setIsFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            try {
                const result = await Xrm.WebApi.online.retrieveMultipleRecords(
                    "msdyn_componentlayer",
                    `?$select=${SELECT}&$filter=(msdyn_componentid eq '${formatId(componentId!).toLowerCase()}' and msdyn_solutioncomponentname eq '${componentName.replace(/'/g, "''")}')`
                );
                if (stale) return;
                setData((result.entities as ComponentLayer[]).sort((a, b) => b.msdyn_order - a.msdyn_order));
            } catch (e: any) {
                if (stale) return;
                setError(e?.message ?? "The solution layers could not be retrieved.");
            }
            setIsFetching(false);
        }
        setIsFetching(true);
        fetchData();

        return () => {
            stale = true;
        };
    }, [componentName, componentId]);

    return [data, isFetching, error];
}
