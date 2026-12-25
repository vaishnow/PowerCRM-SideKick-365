import { useState, useEffect } from 'react'
import { useSnackbar } from 'notistack'
import { debugLog, formatId } from '../../global/common';
import type { ActiveUser } from '../../types/ActiveUser';
import { ConvertToActiveUserObject } from './RetrieveActiveUsersWithSecurityRoles';

export interface UserWithSecurity {
    record: any,
    user: ActiveUser,
    teams: { teamid: string, name: string }[]
}

export function RetrieveUserWithRolesAndTeams(systemuserid: string | null): [UserWithSecurity | null, boolean] {

    const { enqueueSnackbar } = useSnackbar();
    const [data, setData] = useState<UserWithSecurity | null>(null);
    const [isFetching, setFetching] = useState<boolean>(true);

    useEffect(() => {
        debugLog("RetrieveUserWithRolesAndTeams");

        let stale = false;
        async function fetchData() {
            if (!systemuserid) {
                setFetching(false);
                return;
            }

            const record = await Xrm.WebApi.online.retrieveRecord("systemuser", formatId(systemuserid),
                "?$select=systemuserid,fullname,internalemailaddress,domainname,azureactivedirectoryobjectid," +
                "entityimage_url,accessmode,applicationid,isdisabled,islicensed,_businessunitid_value" +
                "&$expand=systemuserroles_association($select=roleid,name,roleidunique,_parentrootroleid_value)," +
                "teammembership_association($select=teamid,name)");

            const user = await ConvertToActiveUserObject(record);
            if (stale) return;

            const teams = (record.teammembership_association as any[])?.map((team: any) => {
                return {
                    teamid: team["teamid"],
                    name: team["name"],
                }
            }) ?? [];

            setData({ record, user, teams });
        }

        setData(null);
        setFetching(true);
        fetchData()
            .catch((e) => { if (!stale) enqueueSnackbar(`RetrieveUserWithRolesAndTeams failed: ${e?.message ?? e}`, { variant: "error", preventDuplicate: true }); })
            .finally(() => { if (!stale) setFetching(false); });
        return () => { stale = true; };

    }, [systemuserid, enqueueSnackbar]);

    return [data, isFetching];
}
