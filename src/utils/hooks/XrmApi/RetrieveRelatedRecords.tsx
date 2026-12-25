import { useState, useEffect, useMemo } from 'react'
import { useSnackbar } from 'notistack'
import { GetPrimaryIdAttribute } from '../../global/common';
import { RetrievePrimaryIdAttribute } from './RetrievePrimaryIdAttribute';
import type { LookupValue } from '../../types/LookupValue';
import type { RelatedRecordRequest } from '../../types/requestsType';
import { useDictionnary } from '../use/useDictionnary';

export function RetrieveRelatedRecords(entityName: string, recordId: string | undefined, relatedRecords: RelatedRecordRequest[], refreshKey?: number): [{ [relationshipName: string]: LookupValue[] | null }, boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<{ [relationshipName: string]: LookupValue[] | null }>({});
    const [isFetching, setIsFetching] = useState<boolean>(false);

    const _referencedRecordid = useMemo(() => recordId, [recordId]);
    const _referencedEntityName = useMemo(() => entityName, [entityName]);

    const { dict: relatedRecordPrimaryAttributes, setDict: setRelatedRecordPrimaryAttributes, setValue: setRelatedRecordPrimaryAttributesItem } = useDictionnary<{ primaryId: string }>({});
    const [init, setInit] = useState(false);

    useEffect(() => {
        let stale = false;
        setInit(false);
        setRelatedRecordPrimaryAttributes({});
        Promise.all(relatedRecords.map(async r => {
            const primaryIdAttribute = await GetPrimaryIdAttribute(r.entityName);
            if (stale) return;
            setRelatedRecordPrimaryAttributesItem(r.navigationPropertyName, { primaryId: primaryIdAttribute });
        })).then(() => {
            if (!stale) setInit(true);
        })
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRelatedRecords failed: ${e?.message ?? e}`, { key: "RetrieveRelatedRecords", variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };
    }, [relatedRecords, setRelatedRecordPrimaryAttributes, setRelatedRecordPrimaryAttributesItem, enqueueSnackbar]);

    const primaryIdReferencedEntity = RetrievePrimaryIdAttribute(_referencedEntityName);

    // Not in the fetch effect: a refresh keeps the current list on screen until the new one is there.
    useEffect(() => {
        setData({});
    }, [_referencedRecordid, primaryIdReferencedEntity, init]);

    useEffect(() => {

        if (!_referencedEntityName || !_referencedRecordid || !primaryIdReferencedEntity || !init) {
            setData({});
            setIsFetching(false);
            return;
        }
        let stale = false;
        async function fetchData() {

            if (!_referencedEntityName || !_referencedRecordid || !primaryIdReferencedEntity || !init) return;

            try {
                const expand = Object.entries(relatedRecordPrimaryAttributes).map(([key, value]) => `${key}($select=${value.primaryId})`);

                const results = await Xrm.WebApi.online.retrieveRecord(_referencedEntityName, _referencedRecordid, "?$select=" + primaryIdReferencedEntity + "&$expand=" + expand);
                if (stale) return;

                const computedResult: { [relationshipName: string]: LookupValue[] | null } = {};

                relatedRecords.forEach(r => {
                    const relationshipAttributeContent = results[r.navigationPropertyName];
                    if (relationshipAttributeContent instanceof Array) {
                        computedResult[r.relationshipSchemaName] =
                            relationshipAttributeContent.map((relatedRecord: any) => {
                                const primaryAttributes = relatedRecordPrimaryAttributes[r.navigationPropertyName];
                                const primaryId = primaryAttributes?.primaryId;
                                const t: LookupValue = {
                                    id: primaryId ? relatedRecord[primaryId] : '',
                                    entityType: r.entityName,
                                }
                                return t;
                            }) ?? null;
                    }
                    else {
                        const primaryAttributes = relatedRecordPrimaryAttributes[r.navigationPropertyName];
                        const primaryId = primaryAttributes?.primaryId;
                        computedResult[r.relationshipSchemaName] = relationshipAttributeContent ? [{
                            id: primaryId ? relationshipAttributeContent[primaryId] : '',
                            entityType: r.entityName,
                        }] : null;
                    }
                });

                setData(computedResult);
            }
            finally {
                if (!stale) setIsFetching(false);
            }

        }

        setIsFetching(true);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveRelatedRecords failed: ${e?.message ?? e}`, { key: "RetrieveRelatedRecords", variant: "error", preventDuplicate: true }); });
        return () => { stale = true; };

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [_referencedRecordid, primaryIdReferencedEntity, init, refreshKey, enqueueSnackbar]);

    return [data, isFetching];
}