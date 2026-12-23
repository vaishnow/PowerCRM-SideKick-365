import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrievePrimaryNameAttribute(entityname: string) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<string>("");

    useEffect(() => {
        debugLog("RetrievePrimaryNameAttribute");
        if (!entityname ) return;
        let stale = false;
        async function fetchData() {
            const primaryNameLogicalName = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryNameAttribute;
            if (stale) return;

            setData(primaryNameLogicalName);
        }
        setData("")
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrievePrimaryNameAttribute failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [entityname, enqueueSnackbar]);

    return data;
}