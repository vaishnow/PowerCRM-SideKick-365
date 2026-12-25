import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveRecordsByPrimaryAttributeOrGuid(entityname: string, input: string | null, top: number = 50, extraAttributes: string[] = []) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ entities: any[] }>({ entities: [] });
    const filter = input;
    const extras = extraAttributes.join(",");

    useEffect(() => {
        debugLog("RetrieveRecordsByPrimaryAttributeOrGuid");
        let stale = false;
        async function fetchData() {
            if (entityname && filter) {
                const primaryNameLogicalName = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryNameAttribute;
                const idAttribute = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryIdAttribute;

                const guidregex = /^[{]?[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}[}]?$/;

                const text = encodeURIComponent(filter).replace(/'/g, "''");
                const result = await Xrm.WebApi.online
                    .retrieveMultipleRecords(
                        entityname,
                        "?$select=" +
                        primaryNameLogicalName +
                        "," +
                        idAttribute +
                        (extras ? "," + extras : "") +
                        "&$filter=" +
                        (guidregex.test(filter) ? idAttribute + " eq " + filter + " or " : "") +
                        "contains(" +
                        primaryNameLogicalName +
                        ",'" +
                        text +
                        "')" +
                        (extras ? extras.split(",").map((attribute) => ` or contains(${attribute},'${text}')`).join("") : "") +
                        "&$top=" + top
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

    }, [entityname, filter, extras, enqueueSnackbar]);

    return data;
}