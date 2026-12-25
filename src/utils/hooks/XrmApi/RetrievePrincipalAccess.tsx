import { useState, useEffect } from 'react'
import { debugLog, formatId } from '../../global/common';
import { buildHeaders, defaultWriteSettings, getApiUrl, rejectFromResponse } from '../../global/dataverseRequest';

/** Rights of a user on one record, sharing included. An empty array means no access, null means not known (yet). */
export function RetrievePrincipalAccess(systemuserid: string, entityname?: string, recordid?: string): [string[] | null, string | null] {

    const [data, setData] = useState<string[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        debugLog("RetrievePrincipalAccess");

        setData(null);
        setError(null);
        if (!entityname || !recordid) return;

        let stale = false;
        async function fetchData(entityname: string, recordid: string) {
            const setName = (await Xrm.Utility.getEntityMetadata(entityname)).EntitySetName;
            const target = encodeURIComponent(`{'@odata.id':'${setName}(${formatId(recordid)})'}`);
            const response = await fetch(
                `${getApiUrl()}systemusers(${formatId(systemuserid)})/Microsoft.Dynamics.CRM.RetrievePrincipalAccess(Target=@tid)?@tid=${target}`,
                { method: "GET", headers: buildHeaders(defaultWriteSettings) }
            );
            if (!response.ok) return rejectFromResponse(response);

            const rights: string = (await response.json()).AccessRights;
            if (stale) return;
            setData(rights === "None" ? [] : rights.split(",").map((right) => right.trim().replace(/Access$/, "")));
        }

        fetchData(entityname, recordid)
            .catch((e) => { if (!stale) setError(e?.message ?? String(e)); });
        return () => { stale = true; };

    }, [systemuserid, entityname, recordid]);

    return [data, error];
}
