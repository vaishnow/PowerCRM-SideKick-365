import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';
import { type AttributeMetadata, getMSTypeKeyByValue } from '../../types/requestsType';

export function RetrieveAttributesMetaData(entityname: string): [AttributeMetadata[], boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<AttributeMetadata[]>([]);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const _entityname = entityname;
    // const idAttribute = RetrievePrimaryIdAttribute(entityname);

    useEffect(() => {
        debugLog("RetrieveAttributesMetaData");
        if (!_entityname) {
            setIsFetching(false);
            return;
        }
        // if (!_entityname || !idAttribute) return;
        let stale = false;
        async function fetchData() {
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                "/api/data/v9.0/EntityDefinitions(LogicalName='" +
                _entityname + "')/Attributes?$filter=DisplayName ne null and AttributeOf eq null and IsValidForRead eq true and IsLogical eq false and AttributeType ne 'Uniqueidentifier' and (IsFilterable eq true or IsValidODataAttribute eq true)", {
                // _entityname + "')/Attributes?$filter=DisplayName ne null and AttributeOf eq null and IsValidForRead eq true and IsLogical eq false and (AttributeType ne 'Uniqueidentifier' or LogicalName eq '" + idAttribute + "') and (IsFilterable eq true or IsValidODataAttribute eq true)", {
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

            const dataM: AttributeMetadata[] = results.value?.map((attribute: any) => {
                const t: AttributeMetadata = {
                    MetadataId: attribute.MetadataId,
                    LogicalName: attribute.LogicalName,
                    DisplayName: attribute?.DisplayName?.UserLocalizedLabel?.Label || attribute.SchemaName,
                    SchemaName: attribute.SchemaName,
                    MStype: attribute["@odata.type"] ? getMSTypeKeyByValue(attribute["@odata.type"].replace("#", "")) : attribute.AttributeType,
                    IsValidForCreate: attribute.IsValidForCreate,
                    IsValidForForm: attribute.IsValidForForm,
                    IsValidForGrid: attribute.IsValidForGrid,
                    IsValidForRead: attribute.IsValidForRead,
                    IsValidForUpdate: attribute.IsValidForUpdate,
                    IsValidODataAttribute: attribute.IsValidODataAttribute,
                    RequiredLevel: attribute.RequiredLevel?.Value,
                    Parameters: {
                        MinValue: attribute.MinValue,
                        MaxValue: attribute.MaxValue,
                        Precision: attribute.Precision,
                        MaxLength: attribute.MaxLength,
                        Target: attribute.Targets?.at(0),
                        Targets: attribute.Targets ?? [],
                        Format: attribute.Format,
                        DateTimeBehavior: attribute.DateTimeBehavior?.Value
                    }
                };
                return t
            });
            setData(dataM)
        }
        setIsFetching(true)
        setData([])
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveAttributesMetaData failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });
        return () => { stale = true; };

    }, [_entityname, enqueueSnackbar]);

    return [data, isFetching];
}