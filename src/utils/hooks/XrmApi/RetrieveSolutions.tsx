import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import type { SolutionItem } from '../../types/SolutionItem';

export function RetrieveSolutions(): [SolutionItem[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<SolutionItem[]>([]);
    const [isFetching, setIsFetching] = useState<boolean>(false);

    useEffect(() => {
        debugLog("RetrieveSolutions");
        async function fetchData() {
            const result = await Xrm.WebApi.online.retrieveMultipleRecords("solution", "?$select=solutionid,friendlyname,uniquename");
            setData(result.entities.map<SolutionItem>(r => {
                return {
                    solutionid: r["solutionid"],
                    displayName: r["friendlyname"],
                    uniqueName: r["uniquename"],
                }
            }));
        }
        setIsFetching(true);
        setData([]);
        fetchData()
            .catch((e) => enqueueSnackbar(`RetrieveSolutions failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }))
            .finally(() => setIsFetching(false));
    }, [enqueueSnackbar]);

    return [data, isFetching];
}