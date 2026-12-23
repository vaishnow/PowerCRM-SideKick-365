import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import type { SecurityRole } from '../../types/SecurityRole';


export function RetrieveSecurityRole(): [SecurityRole[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<SecurityRole[]>([]);
    const [isFetching, setFetching] = useState<boolean>(false)

    useEffect(() => {

        async function fetchData() {
            debugLog("RetrieveSecurityRole");

            const result = await Xrm.WebApi.online.retrieveMultipleRecords("role", "?$select=roleid,name,roleidunique&$filter=_parentroleid_value eq null&$orderby=name asc");

            setData(result.entities.map<SecurityRole>(role => {
                return {
                    name: role["name"],
                    roleid: role["roleid"],
                    uniqueid: role["roleidunique"],
                }

            }));
        }
        setData([])
        setFetching(true)
        fetchData()
            .catch((e) => enqueueSnackbar(`RetrieveSecurityRole failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }))
            .finally(() => setFetching(false));

    }, [enqueueSnackbar]);

    return [data, isFetching];
}