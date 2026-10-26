import { useCallback, useEffect, useState } from "react";

import { debugLog, formatId } from "../../global/common";

export type SystemForm = { name: string; formxml: string; versionNumber: number | null };

export function RetrieveSystemForm(formId: string | undefined): [SystemForm | null, boolean, () => void] {
    const [data, setData] = useState<SystemForm | null>(null);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [launchFlag, setLaunchFlag] = useState<boolean>(false);

    const refresh = useCallback(() => {
        setLaunchFlag((prev) => !prev);
    }, []);

    const _formId = formId;

    useEffect(() => {
        debugLog("RetrieveSystemForm");
        setData(null);
        if (!_formId) {
            setIsFetching(false);
            return;
        }

        async function fetchData() {
            const result = await Xrm.WebApi.online.retrieveRecord(
                "systemform",
                formatId(_formId!),
                "?$select=name,formxml,versionnumber"
            );
            setData({
                name: result["name"],
                formxml: result["formxml"],
                versionNumber: result["versionnumber"] ?? null
            });
            setIsFetching(false);
        }

        setIsFetching(true);
        fetchData();
    }, [_formId, launchFlag]);

    return [data, isFetching, refresh];
}
