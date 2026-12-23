import { useState, useEffect, useMemo } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';
import type { RelationShipMetadata, RelationShipMetadataOneToMany } from '../../types/requestsType';

export function RetrieveRelationShipOneToMany(entityname: string): [RelationShipMetadataOneToMany[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<RelationShipMetadataOneToMany[]>([])
    const [isFetching, setIsFetching] = useState<boolean>(false)
    const _entityname = useMemo(() => entityname, [entityname]);

    useEffect(() => {
        debugLog("RetrieveRelationShipOneToMany");
        if (!_entityname) {
            setIsFetching(false);
            return;
        }
        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions(LogicalName='" +
                _entityname + "')/OneToManyRelationships?$select=SchemaName,RelationshipType,IsCustomRelationship,IsValidForAdvancedFind,ReferencedAttribute,ReferencedEntity,ReferencingAttribute,ReferencingEntity,ReferencedEntityNavigationPropertyName,ReferencingEntityNavigationPropertyName,CascadeConfiguration", {
                method: "GET",
                headers: {
                    "OData-MaxVersion": "4.0",
                    "OData-Version": "4.0",
                    "Content-Type": "application/json; charset=utf-8",
                    "Accept": "application/json",
                    "Prefer": "odata.include-annotations=*"
                }
            });

            if (!response.ok) await rejectFromResponse(response);
            const results = await response.json();
            if (stale) return;

            results.value?.sort((a: any, b: any) => {
                var n = a.DisplayName?.UserLocalizedLabel?.Label?.localeCompare(b.DisplayName?.UserLocalizedLabel?.Label);
                if (n != null && n !== 0) {
                    return n;
                }
                return a.SchemaName.localeCompare(b.SchemaName);
            });
            
            setData(results.value)
        }
        setIsFetching(true)
        setData([])
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRelationShipOneToMany failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });
        return () => { stale = true; };

    }, [_entityname, enqueueSnackbar]);

    return [data, isFetching];
}