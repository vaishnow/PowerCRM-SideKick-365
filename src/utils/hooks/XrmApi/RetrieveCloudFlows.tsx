import { useSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";

import { parseCloudFlowTriggers } from "../../components/workflowExplorer/utils";
import { debugLog } from "../../global/common";
import { type CloudFlowRow } from "../../types/WorkflowExplorer";

const SELECT = "workflowid,name,statecode,statuscode,ismanaged,modifiedon,clientdata";

/**
 * Cloud flows (category 5) always store primaryentity 'none', so they cannot be filtered
 * on the entity server-side. The clientdata is narrowed with contains(), then parsed to
 * confirm the flow really has a Dataverse trigger on entityName.
 * Fetching is deferred until enabled, because clientdata runs up to 1MB per row.
 */
export function RetrieveCloudFlows(
    entityName: string | undefined,
    enabled: boolean
): [CloudFlowRow[], boolean, () => void] {
    const [data, setData] = useState<CloudFlowRow[]>([]);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [launchFlag, setLaunchFlag] = useState<boolean>(false);
    const { enqueueSnackbar } = useSnackbar();

    const refresh = useCallback(() => {
        setLaunchFlag((prev) => !prev);
    }, []);

    const _entityName = entityName;

    useEffect(() => {
        debugLog("RetrieveCloudFlows");
        setData([]);
        if (!_entityName || !enabled) {
            setIsFetching(false);
            return;
        }

        let stale = false;
        async function fetchData() {
            const result = await Xrm.WebApi.online.retrieveMultipleRecords(
                "workflow",
                `?$select=${SELECT}&$filter=category eq 5 and type eq 1 and contains(clientdata,'${_entityName}')&$orderby=name asc`
            );

            const flows = result.entities.reduce<CloudFlowRow[]>((rows, entity) => {
                const { clientdata, ...flow } = entity;
                const triggers = parseCloudFlowTriggers(clientdata, _entityName!);
                if (triggers.length) rows.push({ ...flow, triggers } as CloudFlowRow);
                return rows;
            }, []);

            if (stale) return;
            setData(flows);
        }

        setIsFetching(true);
        fetchData()
            .catch((e) => {
                if (!stale) enqueueSnackbar(`RetrieveCloudFlows failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true });
            })
            .finally(() => {
                if (!stale) setIsFetching(false);
            });
        return () => {
            stale = true;
        };
    }, [_entityName, enabled, launchFlag, enqueueSnackbar]);

    return [data, isFetching, refresh];
}
