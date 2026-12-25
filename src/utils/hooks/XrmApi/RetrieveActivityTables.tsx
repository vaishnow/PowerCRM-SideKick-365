import { useEffect, useState } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';

/** Logical names of every activity table, custom ones included. */
export function RetrieveActivityTables(): string[] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<string[]>(["activitypointer"]);

    useEffect(() => {
        debugLog("RetrieveActivityTables");
        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions?$select=LogicalName&$filter=IsActivity eq true", {
                method: "GET",
                headers: {
                    "OData-MaxVersion": "4.0",
                    "OData-Version": "4.0",
                    "Content-Type": "application/json; charset=utf-8",
                    "Accept": "application/json"
                }
            });

            if (!response.ok) await rejectFromResponse(response);
            const results = await response.json();
            if (stale) return;
            setData(["activitypointer", ...results.value.map((entity: any) => entity.LogicalName)]);
        }
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveActivityTables failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [enqueueSnackbar]);

    return data;
}
