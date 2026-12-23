import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveSetName(entityname: string) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<string>();
    const _entityname = entityname;

    useEffect(() => {
        debugLog("RetrieveViews");     
        if (!_entityname) {
            setData(undefined)
            return;
        }
        let stale = false;
        async function fetchData() {
            const result = await Xrm.Utility.getEntityMetadata(_entityname)
            if (stale) return;
            setData(result.EntitySetName);
        }
        setData(undefined);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveSetName failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [_entityname, enqueueSnackbar]);

    return data;
}