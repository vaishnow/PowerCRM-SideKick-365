import { useState, useMemo, useEffect } from 'react';
import { useSnackbar } from 'notistack';
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';
import { type RelationShipMetadata, type RelationShipMetadataManyToOne, type RelationShipMetadataOneToMany, RelationshipType } from '../../types/requestsType';

export function RetrieveRelationShipManyToOne(entityname: string): [RelationShipMetadataManyToOne[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<RelationShipMetadataManyToOne[]>([])
    const [isFetching, setIsFetching] = useState<boolean>(false)
    const _entityname = useMemo(() => entityname, [entityname]);

    useEffect(() => {
        debugLog("RetrieveRelationShipManyToOne");
        if (!_entityname) {
            setIsFetching(false);
            return;
        }
        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions(LogicalName='" +
                _entityname + "')/ManyToOneRelationships?$select=SchemaName,RelationshipType,IsCustomRelationship,IsValidForAdvancedFind,ReferencedAttribute,ReferencedEntity,ReferencingAttribute,ReferencingEntity,ReferencedEntityNavigationPropertyName,ReferencingEntityNavigationPropertyName,CascadeConfiguration", {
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
            
            setData(results.value.map((r: RelationShipMetadataOneToMany) => {
                return {
                    ...r,
                    RelationshipType: RelationshipType.ManyToOneRelationship
                }
            }))
        }
        setIsFetching(true)
        setData([])
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRelationShipManyToOne failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });
        return () => { stale = true; };

    }, [_entityname, enqueueSnackbar]);

    return [data, isFetching];
}