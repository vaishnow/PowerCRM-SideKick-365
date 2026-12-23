import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';

export function RetrieveObjectTypeCodeByName(entityname: string): [number | undefined, boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<number>();
    const [isFetching, setIsFetching] = useState<boolean>(false);

    useEffect(() => {
        debugLog("RetrieveObjectTypeCodeByName");
        if (!entityname) {
            setIsFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions(LogicalName='" + entityname + "')?$select=ObjectTypeCode", {
                method: "GET",
                headers: {
                    "OData-MaxVersion": "4.0",
                    "OData-Version": "4.0",
                    "Content-Type": "application/json; charset=utf-8",
                    "Accept": "application/json",
                    "Prefer": "odata.include-annotations=*"
                }
            });

            if (!response.ok) await rejectFromResponse(response);
            const results = await response.json();
            if (stale) return;

            setData(results.ObjectTypeCode);
        }
        setIsFetching(true);
        setData(undefined);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveObjectTypeCodeByName failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });
        return () => { stale = true; };

    }, [entityname, enqueueSnackbar]);

    return [data, isFetching];
}