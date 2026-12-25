import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import { useMemo, useState } from "react";

import { CustomLoadingOverlay } from "../../utils/components/MetadataBrowser/StyledDataGrid";
import { RetrieveUserPrivileges } from "../../utils/hooks/XrmApi/RetrieveUserPrivileges";
import {
    RetrieveUserWithRolesAndTeams,
    type UserWithSecurity
} from "../../utils/hooks/XrmApi/RetrieveUserWithRolesAndTeams";
import { diffUsers, type UserPrivilege } from "./privileges";
import UserPicker, { type PickedUser } from "./UserPicker";

interface CompareUsersProps {
    userSecurity: UserWithSecurity | null;
    privileges: UserPrivilege[];
    isFetching: boolean;
    error: string | null;
}

function CompareUsers(props: CompareUsersProps) {
    const { userSecurity, privileges, isFetching, error } = props;

    const [picked, setPicked] = useState<PickedUser | null>(null);
    const [otherSecurity, isOtherUserFetching] = RetrieveUserWithRolesAndTeams(picked?.systemuserid ?? null);
    const [otherPrivileges, isOtherPrivilegesFetching, otherError] = RetrieveUserPrivileges(
        otherSecurity?.user ?? null
    );

    const isLoading = isFetching || isOtherUserFetching || (!!otherSecurity && isOtherPrivilegesFetching);
    const anyError = error ?? otherError;

    // Stays null until both sides are complete: a half-loaded user would show up as differences.
    const differences = useMemo(() => {
        if (!userSecurity || !otherSecurity || isLoading || anyError) return null;
        return diffUsers({ ...userSecurity, privileges }, { ...otherSecurity, privileges: otherPrivileges });
    }, [userSecurity, privileges, otherSecurity, otherPrivileges, isLoading, anyError]);

    const columns = useMemo<GridColDef[]>(
        () => [
            {
                field: "type",
                headerName: "Type",
                width: 80,
                type: "singleSelect",
                valueOptions: ["Role", "Team", "Privilege"]
            },
            { field: "name", headerName: "Name", flex: 2 },
            { field: "first", headerName: userSecurity?.user.fullname ?? "", flex: 1 },
            { field: "second", headerName: otherSecurity?.user.fullname ?? "", flex: 1 }
        ],
        [userSecurity, otherSecurity]
    );

    return (
        <>
            <Box pt={1}>
                <UserPicker value={picked} onPick={setPicked} placeholder="Compare with: name, email or Guid" />
            </Box>

            {anyError && (
                <Typography variant="caption" color="error">
                    {anyError}
                </Typography>
            )}
            {differences?.length === 0 && (
                <Typography variant="caption">No differences in roles, teams or privileges.</Typography>
            )}

            {picked && !anyError && (isLoading || !!differences?.length) && (
                <Box flexGrow={1} minHeight={0}>
                    <DataGrid
                        rows={differences ?? []}
                        columns={columns}
                        loading={isLoading}
                        initialState={{ pagination: { paginationModel: { pageSize: -1 } } }}
                        rowHeight={32}
                        columnHeaderHeight={36}
                        disableRowSelectionOnClick
                        hideFooter
                        slots={{ loadingOverlay: CustomLoadingOverlay }}
                    />
                </Box>
            )}
        </>
    );
}

export default CompareUsers;
