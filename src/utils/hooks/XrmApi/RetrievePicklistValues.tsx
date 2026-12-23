import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog } from '../../global/common';
import { rejectFromResponse } from '../../global/dataverseRequest';
import { MSType } from '../../types/requestsType';

export interface PickList {
    IsGlobal:boolean;
    IsManaged:boolean;
    IsCustomOptionSet:boolean;
    Name:string;
    ExternalTypeName:string;
    OptionSetType:string;
    Options:PickListOption[];
    DisplayName:Description;
    Description:Description;
}

export interface PickListOption {
    Value: number;
    Color: null | string;
    IsManaged: boolean;
    ExternalValue: null | string;
    ParentValues: any[];
    Tag: null;
    MetadataId: null;
    HasChanged: null;
    DefaultStatus?: number;
    InvariantName?: string;
    Label: Description;
    Description: Description;
    State?: number;
    TransitionData?: string;
}

export interface Description {
    LocalizedLabels: LocalizedLabel[];
    UserLocalizedLabel: LocalizedLabel | null;
}

export interface LocalizedLabel {
    Label: string;
    LanguageCode: number;
    IsManaged: boolean;
    MetadataId: string;
    HasChanged: null;
}


export function RetrievePicklistValues(entityname: string, type: MSType, fieldname?: string): [{ [attributeLogicalName: string]: PickList }, boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ [attributeLogicalName: string]: PickList }>({});
    const [isFetching, setIsFetching] = useState<boolean>(false);

    useEffect(() => {
        debugLog("RetrievePicklistValues");
        if (!entityname || !type) {
            setIsFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            const _filter = fieldname ? `&$filter=LogicalName eq '${fieldname}'` : '';
            const response = await fetch(
                Xrm.Utility.getGlobalContext().getClientUrl() +
                `/api/data/v9.0/EntityDefinitions(LogicalName='${entityname}')/Attributes/${type}?$select=LogicalName${_filter}&$expand=OptionSet`, {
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


            const values: { [attributeLogicalName: string]: PickList } = results.value?.reduce((previousValue: any, currentValue: any, currentIndex: number, array: any[]) => ({ ...previousValue, [currentValue.LogicalName]: currentValue.OptionSet }), {});

            setData(values);
        }
        setIsFetching(true);
        setData({})
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrievePicklistValues failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setIsFetching(false); });
        return () => { stale = true; };

    }, [fieldname, type, entityname, enqueueSnackbar]);

    return [data, isFetching];
}