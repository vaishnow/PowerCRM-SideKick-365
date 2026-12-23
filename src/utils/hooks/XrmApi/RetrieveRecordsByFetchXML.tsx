import { useState, useEffect, useMemo } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveRecordsByFetchXML(entityname: string, fetchXML: string) : [any[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<any[]>([])
    const [isFetching, setFetching] = useState<boolean>(false)
    const _entityname = entityname;
    const _fetchXML = useMemo(() => "?fetchXml=" + fetchXML, [fetchXML]);

    useEffect(() => {
        debugLog("RetrieveRecordsByFetchXML");
        if (!_entityname || _fetchXML === "?fetchXml=") {
            setFetching(false)
            setData([])
            return
        }
        let stale = false;
        async function fetchData() {                        
            const results = await Xrm.WebApi.retrieveMultipleRecords(_entityname, _fetchXML);
            if (stale) return;

            for (let i = 0; i < results.entities.length; i++) {
                results.entities[i].id = i;
            }            
            setData(results.entities)
        }
        setFetching(true)
        setData([])
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRecordsByFetchXML failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setFetching(false); });
        return () => { stale = true; };

    }, [_entityname, _fetchXML, enqueueSnackbar]);

    return [data, isFetching];
}