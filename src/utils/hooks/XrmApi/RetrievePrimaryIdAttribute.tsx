import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrievePrimaryIdAttribute(entityname: string) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<string>("");

    useEffect(() => {
        debugLog("RetrievePrimaryIdAttribute");
        if (!entityname ) return;
        let stale = false;
        async function fetchData() {
            const primaryNameLogicalName = (await Xrm.Utility.getEntityMetadata(entityname)).PrimaryIdAttribute;
            if (stale) return;

            setData(primaryNameLogicalName);
        }
        setData("")
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrievePrimaryIdAttribute failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [entityname, enqueueSnackbar]);

    return data;
}