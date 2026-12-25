import { useState, useEffect } from 'react'
import { mergePrivileges, type RolePrivilege, type UserPrivilege } from '../../../processes/userSecurity/privileges';
import { debugLog } from '../../global/common';
import { buildHeaders, defaultWriteSettings, getApiUrl, rejectFromResponse } from '../../global/dataverseRequest';
import type { ActiveUser } from '../../types/ActiveUser';

async function retrieveRolePrivileges(roleid: string): Promise<RolePrivilege[]> {
    const response = await fetch(`${getApiUrl()}RetrieveRolePrivilegesRole(RoleId=${roleid})`, {
        method: "GET",
        headers: buildHeaders(defaultWriteSettings)
    });
    if (!response.ok) return rejectFromResponse(response);

    const results = await response.json();
    return (results.RolePrivileges as any[]).map((rolePrivilege: any) => ({
        privilegeId: rolePrivilege["PrivilegeId"],
        name: rolePrivilege["PrivilegeName"],
        depth: rolePrivilege["Depth"],
    }));
}

/**
 * Reads the privileges role by role: RetrieveUserPrivileges hides which role grants what,
 * and reports everything granted through a team as Basic.
 * Stays in the fetching state as long as the user is not loaded.
 */
export function RetrieveUserPrivileges(user: ActiveUser | null): [UserPrivilege[], boolean, string | null] {

    const [data, setData] = useState<UserPrivilege[]>([]);
    const [isFetching, setFetching] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        debugLog("RetrieveUserPrivileges");

        setData([]);
        setError(null);
        setFetching(true);
        if (!user) return;

        let stale = false;
        async function fetchData(user: ActiveUser) {
            const roleIds = Array.from(new Set([...user.securityRoles, ...(user.teamsRoles ?? [])].map((role) => role.roleid)));
            const privilegesByRoleId = new Map(
                await Promise.all(roleIds.map(async (roleid) => [roleid, await retrieveRolePrivileges(roleid)] as const))
            );
            if (stale) return;

            const privileges = Array.from(privilegesByRoleId.values()).flat();

            // PrivilegeName is not always populated, so fill the gaps from the privilege table.
            if (privileges.some((privilege) => !privilege.name)) {
                const names = await Xrm.WebApi.online.retrieveMultipleRecords("privilege", "?$select=privilegeid,name");
                if (stale) return;
                const nameById = new Map<string, string>(
                    names.entities.map((privilege: any) => [privilege["privilegeid"], privilege["name"]])
                );
                privileges.forEach((privilege) => {
                    privilege.name = privilege.name || nameById.get(privilege.privilegeId) || privilege.privilegeId;
                });
            }

            setData(mergePrivileges(user, privilegesByRoleId));
        }

        fetchData(user)
            .catch((e) => { if (!stale) setError(`Retrieving the role privileges failed: ${e?.message ?? e}`); })
            .finally(() => { if (!stale) setFetching(false); });
        return () => { stale = true; };

    }, [user]);

    return [data, isFetching, error];
}
