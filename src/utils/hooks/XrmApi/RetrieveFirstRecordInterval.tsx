import { useState, useEffect, useMemo, useCallback } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';

export function RetrieveFirstRecordInterval(entityname: string, attributesList: string[], filter: string, orderby?: string): [any | undefined, boolean, () => void] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<any>();
    const [isFetching, setFetching] = useState<boolean>(false);
    const [launchFlag, setLaunchFlag] = useState(false);


    const attributes = useMemo(() => attributesList.join(","), [attributesList]);
    const _entityname = entityname;
    const _filter = filter;

    const refresh = useCallback(() => {
        setLaunchFlag((prev) => !prev);
    }, []);

    useEffect(() => {

        if (!_entityname) {
            setFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            debugLog("RetrieveFirstRecordInterval");

            var options: string = '';
            options += (attributes ? (options ? '&' : '') + "$select=" + attributes : '');
            options += (_filter ? (options ? '&' : '') + '$filter=' + _filter : "");
            options += (orderby ? (options ? '&' : '') + '$orderby=' + orderby : '');

            const result = await Xrm.WebApi.online.retrieveMultipleRecords(_entityname, '?' + options, 1);
            if (stale) return;

            setData(result.entities[0]);
        }
        setData(undefined);
        setFetching(true);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveFirstRecordInterval failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setFetching(false); });
        return () => { stale = true; };

    }, [_entityname, _filter, attributes, launchFlag, orderby, enqueueSnackbar]);

    useEffect(() => {
        setData(undefined);
    }, [_entityname]);

    return [data, isFetching, refresh];
}