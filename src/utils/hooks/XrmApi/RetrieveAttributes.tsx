import { useState, useEffect, useMemo } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveAttributes(entityname: string, recordid: string | undefined, attributesList: string[]): [{ [key: string]: any }, boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ [key: string]: any }>({});
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const attributes = useMemo(() => attributesList.join(","), [attributesList]);
    const _recordid = recordid;
    const _entityname = entityname;

    useEffect(() => {
        debugLog("RetrieveAttributes");
        if (!_entityname || !_recordid || !attributes || attributes.length === 0) {
            setData({});
            setIsFetching(false);
            return;
        }
        let stale = false;
        async function fetchData() {
            if (!_entityname || !_recordid || !attributes || attributes.length === 0) return;
            const result = await Xrm.WebApi.online.retrieveRecord(_entityname, _recordid, "?$select=" + attributes);
            if (stale) return;
            delete result["@odata.context"];
            delete result["@odata.etag"];

            // if (!isObjectEquals(result, data)) {
            setData(result);
            // }
        }
        setIsFetching(true);
        setData({});
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveAttributes failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });

        return () => { stale = true; };
    }, [attributes, _recordid, _entityname, enqueueSnackbar]);

    return [data, isFetching];
}