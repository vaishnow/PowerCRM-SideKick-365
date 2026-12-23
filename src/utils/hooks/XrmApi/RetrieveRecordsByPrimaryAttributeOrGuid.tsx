import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveRecordsByPrimaryAttributeOrGuid(entityname: string, input: string | null, top: number = 50) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ entities: any[] }>({ entities: [] });
    const filter = input;

    useEffect(() => {
        debugLog("RetrieveRecordsByPrimaryAttributeOrGuid");
        let stale = false;
        async function fetchData() {
            if (entityname && filter) {
                const primaryNameLogicalName = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryNameAttribute;
                const idAttribute = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryIdAttribute;

                const guidregex = /^[{]?[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}[}]?$/;

                const result = await Xrm.WebApi.online
                    .retrieveMultipleRecords(
                        entityname,
                        "?$select=" +
                        primaryNameLogicalName +
                        "," +
                        idAttribute +
                        "&$filter=" +
                        (guidregex.test(filter) ? idAttribute + " eq " + filter + " or " : "") +
                        "contains(" +
                        primaryNameLogicalName +
                        ",'" +
                        encodeURIComponent(filter).replace(/'/g, "''") +
                        "')&$top=" + top
                    );
                if (stale) return;
                setData(result);
            } else {
                setData({ entities: [] })
            }
        }
        setData({ entities: [] })
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRecordsByPrimaryAttributeOrGuid failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [entityname, filter, enqueueSnackbar]);

    return data;
}