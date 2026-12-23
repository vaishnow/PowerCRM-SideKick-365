import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog, isObjectEquals } from '../../global/common';

export function RetrieveRecordsByFilter(entityname: string, attributesList: string[], filter: string, orderby?: string): [any[], boolean, () => void] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<any[]>([]);
    const [isFetching, setFetching] = useState<boolean>(false);
    const [launchFlag, setLaunchFlag] = useState<boolean>(false);

    const isRunning = useRef(false);
    const refresh = useCallback(() => {
        // Polling faster than the server answers would otherwise discard every answer.
        if (isRunning.current) return;
        setLaunchFlag((prev) => !prev);
    }, []);


    const attributes = useMemo(() => attributesList.join(","), [attributesList]);
    const _entityname = entityname;
    const _filter = filter;

    useEffect(() => {

        if (!_entityname) {
            isRunning.current = false;
            setFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            debugLog("RetrieveRecordsByFilter");

            var options: string = '';
            options += (attributes ? (options ? '&' : '') + "$select=" + attributes : '');
            options += (_filter ? (options ? '&' : '') + '$filter=' + _filter : "");
            options += (orderby ? (options ? '&' : '') + '$orderby=' + orderby : '');

            const result = await Xrm.WebApi.online.retrieveMultipleRecords(_entityname, '?' + options);
            if (stale) return;

            if (!isObjectEquals(result.entities, data)) {
                setData(result.entities);
            }
        }
        isRunning.current = true;
        setFetching(true);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRecordsByFilter failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => {
                if (stale) return;
                isRunning.current = false;
                setFetching(false);
            });
        return () => { stale = true; };

    }, [_entityname, _filter, attributes, data, launchFlag, orderby, enqueueSnackbar]);

    useEffect(() => {
        setData([]);
    }, [_entityname]);

    return [data, isFetching, refresh];
}