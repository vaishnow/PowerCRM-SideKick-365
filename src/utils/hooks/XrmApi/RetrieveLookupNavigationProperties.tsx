import { useEffect, useState } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';

/**
 * Navigation property name to use in "<navproperty>@odata.bind", per target entity.
 * Polymorphic lookups (several Targets) need the target-qualified name, which is only
 * authoritative in the ManyToOne relationship metadata.
 */
export function RetrieveLookupNavigationProperties(entityname: string, attributename: string) {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ [target: string]: string }>({});

    useEffect(() => {
        debugLog("RetrieveLookupNavigationProperties");
        if (!entityname || !attributename) {
            setData({});
            return;
        }
        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions(LogicalName='" + entityname +
                "')/ManyToOneRelationships?$select=ReferencedEntity,ReferencingEntityNavigationPropertyName&$filter=ReferencingAttribute eq '" + attributename + "'", {
                method: "GET",
                headers: {
                    "OData-MaxVersion": "4.0",
                    "OData-Version": "4.0",
                    "Content-Type": "application/json; charset=utf-8",
                    "Accept": "application/json"
                }
            });

            if (!response.ok) await rejectFromResponse(response);
            const results = await response.json();
            if (stale) return;
            setData(Object.fromEntries(
                results.value?.map((r: any) => [r.ReferencedEntity, r.ReferencingEntityNavigationPropertyName]) ?? []
            ));
        }
        setData({});
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveLookupNavigationProperties failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

    }, [entityname, attributename, enqueueSnackbar]);

    return data;
}
