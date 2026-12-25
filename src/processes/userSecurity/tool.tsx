import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PersonIcon from "@mui/icons-material/Person";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Tab, { tabClasses } from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import {
    DataGrid,
    gridClasses,
    type GridColDef,
    gridFilteredSortedRowEntriesSelector,
    GridToolbarContainer,
    GridToolbarExport,
    GridToolbarFilterButton,
    useGridApiContext
} from "@mui/x-data-grid";
import { SnackbarProvider } from "notistack";
import { forwardRef, useCallback, useMemo, useState } from "react";

import RolesDisplayList from "../../processes/impersonation/shared/RolesDisplayList";
import AvatarColor from "../../utils/components/AvatarColor";
import DetailsSnackbar from "../../utils/components/DetailsSnackbar";
import FilterInput from "../../utils/components/FilterInput";
import { CustomLoadingOverlay, CustomNoRowsOverlay } from "../../utils/components/MetadataBrowser/StyledDataGrid";
import OpenRecordButton from "../../utils/components/OpenRecordButton";
import TooltipInfo from "../../utils/components/TooltipInfo";
import TypographyCopy from "../../utils/components/TypographyCopy";
import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { formatId, getBapEnvironmentId } from "../../utils/global/common";
import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import { useCurrentRecord } from "../../utils/hooks/use/useCurrentRecord";
import { RetrievePrincipalAccess } from "../../utils/hooks/XrmApi/RetrievePrincipalAccess";
import { RetrieveUserPrivileges } from "../../utils/hooks/XrmApi/RetrieveUserPrivileges";
import { RetrieveUserWithRolesAndTeams } from "../../utils/hooks/XrmApi/RetrieveUserWithRolesAndTeams";
import CompareUsers from "./CompareUsers";
import { PRIVILEGE_DEPTH_ORDER } from "./privileges";
import UserPicker, { type PickedUser } from "./UserPicker";
import UserSettings from "./UserSettings";

class UserSecurityProcess extends ProcessButton {
    static id = "usersecurity";
    constructor() {
        super("usersecurity");
        this.process = UserSecurityContainer;
    }
}

const FORMATTED_SUFFIX = "@OData.Community.Display.V1.FormattedValue";

const DETAIL_FIELDS: { label: string; key: string; formatted?: boolean }[] = [
    { label: "User Id", key: "systemuserid" },
    { label: "Email", key: "internalemailaddress" },
    { label: "User Name", key: "domainname" },
    { label: "Azure Object Id", key: "azureactivedirectoryobjectid" },
    { label: "Access Mode", key: "accessmode", formatted: true },
    { label: "Application Id", key: "applicationid" },
    { label: "Disabled", key: "isdisabled", formatted: true },
    { label: "Licensed", key: "islicensed", formatted: true },
    { label: "Business Unit", key: "_businessunitid_value", formatted: true }
];

const PRIVILEGE_COLUMNS: GridColDef[] = [
    { field: "name", headerName: "Privilege", flex: 1 },
    {
        field: "action",
        headerName: "Action",
        width: 80,
        type: "singleSelect",
        valueOptions: ["Create", "Read", "Write", "Delete", "Append", "AppendTo", "Assign", "Share"]
    },
    { field: "table", headerName: "Table", flex: 1 },
    { field: "depth", headerName: "Depth", width: 75, type: "singleSelect", valueOptions: PRIVILEGE_DEPTH_ORDER },
    {
        field: "grantedBy",
        headerName: "Granted by",
        flex: 1,
        renderCell: (params) => (
            <Typography variant="inherit" noWrap title={params.value}>
                {params.value}
            </Typography>
        )
    }
];

const DEPTH_CAVEAT =
    "Depth is the highest one granted. Through a team, Local and Deep are measured from the business unit of the team, which can differ from the one of the user. Granted by lists every role with its own depth.";

function PrivilegeToolbar() {
    const apiRef = useGridApiContext();
    const copy = useCopyWithSnack({ textPrefix: "Privileges" });

    const copyRows = () => {
        const rows = gridFilteredSortedRowEntriesSelector(apiRef).map(({ model }) =>
            [model.name, model.action, model.table, model.depth, model.grantedBy].join("\t")
        );
        copy(["Privilege\tAction\tTable\tDepth\tGranted by", ...rows].join("\n"));
    };

    return (
        <GridToolbarContainer>
            <GridToolbarFilterButton />
            <Button size="small" startIcon={<ContentCopyIcon />} onClick={copyRows}>
                Copy rows
            </Button>
            <GridToolbarExport
                csvOptions={{ fileName: "user-privileges", allColumns: true }}
                printOptions={{ disableToolbarButton: true }}
            />
        </GridToolbarContainer>
    );
}

function RecordAccess(props: { userId: string }) {
    const { entityName, recordId } = useCurrentRecord();
    const [rights, error] = RetrievePrincipalAccess(props.userId, entityName, recordId);

    if (!entityName || !recordId) return null;

    return (
        <Typography variant="caption" color={error ? "error" : undefined}>
            <b>This {entityName} record:</b>{" "}
            {error ? `access unknown - ${error}` : !rights ? "..." : rights.length === 0 ? "No access" : rights.join(", ")}
        </Typography>
    );
}

function DetailRow(props: { label: string; value: string }) {
    const { label, value } = props;

    return (
        <Stack
            direction="row"
            spacing={1}
            justifyContent="space-between"
            alignItems="baseline"
            minWidth={0}
            px={0.5}
            borderRadius={1}
            sx={{ "&:hover": { bgcolor: "action.hover" } }}>
            <Typography whiteSpace="nowrap" sx={{ fontSize: "1em", opacity: 0.75 }}>
                {label}
            </Typography>
            <TypographyCopy
                copyValue={value}
                title={value ? `${value}\n(click to copy)` : ""}
                noWrap
                flexGrow={1}
                textAlign="right"
                fontSize="1em"
                style={{ cursor: "pointer" }}>
                {value}
            </TypographyCopy>
        </Stack>
    );
}

function OrgContext() {
    const context = useMemo(() => {
        const globalContext = Xrm.Utility.getGlobalContext();
        return [
            { label: "Org", value: globalContext.getOrgUniqueName() },
            { label: "Version", value: globalContext.getVersion() },
            { label: "Client Url", value: globalContext.getClientUrl() },
            { label: "Environment Id", value: getBapEnvironmentId() ?? "" }
        ];
    }, []);

    return (
        <Stack spacing={0.25}>
            {context.map((item) => (
                <DetailRow key={item.label} label={item.label} value={item.value} />
            ))}
        </Stack>
    );
}

const UserSecurity = forwardRef<ProcessRef, ProcessProps>(function UserSecurity(props: ProcessProps, ref) {
    const [selectedUserId, setSelectedUserId] = useState<string>(() =>
        formatId(Xrm.Utility.getGlobalContext().userSettings.userId)
    );
    const currentUserId = useMemo(
        () => formatId(Xrm.Utility.getGlobalContext().userSettings.userId).toLowerCase(),
        []
    );
    const isSelf = selectedUserId.toLowerCase() === currentUserId;
    const [picked, setPicked] = useState<PickedUser | null>(null);
    const [showDetails, setShowDetails] = useState<boolean>(true);
    const [privilegeFilter, setPrivilegeFilter] = useState<string>("");
    const [activeTab, setActiveTab] = useState<number>(0);

    const [userSecurity, isUserFetching] = RetrieveUserWithRolesAndTeams(selectedUserId);
    const [privileges, isRolesFetching, privilegesError] = RetrieveUserPrivileges(userSecurity?.user ?? null);
    const isPrivilegesFetching = isUserFetching || (!!userSecurity && isRolesFetching);

    const filteredPrivileges = useMemo(
        () => privileges.filter((privilege) => (privilege.name ?? "").toLowerCase().includes(privilegeFilter.toLowerCase())),
        [privileges, privilegeFilter]
    );

    const returnFilterInput = useCallback((str: string) => setPrivilegeFilter(str), []);

    const pickUser = (user: PickedUser) => {
        setPicked(user);
        setSelectedUserId(user.systemuserid);
    };
    const backToMe = () => {
        setPicked(null);
        setSelectedUserId(currentUserId);
    };

    return (
        <Stack direction="column" spacing={0.5} padding="10px" height="calc(100% - 20px)">
            <UserPicker value={picked} onPick={pickUser} placeholder="Search a name, an email or paste a Guid" />

            <Stack direction="row" spacing={1} alignItems="center" pt={0.5}>
                <AvatarColor
                    src={userSecurity?.record?.entityimage_url}
                    fullname={userSecurity?.user?.fullname}
                    size={48}
                    loading={isUserFetching}
                    circularProgressRatio={1.15}
                />
                <Stack minWidth={0}>
                    <Typography noWrap>{userSecurity?.user?.fullname ?? "..."}</Typography>
                    <Typography variant="caption" noWrap sx={{ opacity: 0.75 }}>
                        {userSecurity?.user?.emailAddress}
                    </Typography>
                </Stack>
                <Box ml="auto" whiteSpace="nowrap">
                    {!isSelf && (
                        <Tooltip title="Back to me" disableInteractive>
                            <IconButton size="small" aria-label="Back to me" onClick={backToMe}>
                                <PersonIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                    <OpenRecordButton entityName="systemuser" recordId={selectedUserId} tooltip="Open user record" />
                </Box>
            </Stack>

            <RecordAccess userId={selectedUserId} />

            <Button
                size="small"
                color="inherit"
                aria-expanded={showDetails}
                endIcon={showDetails ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                onClick={() => setShowDetails((previous) => !previous)}
                sx={{ alignSelf: "flex-start", flexShrink: 0 }}>
                Details
            </Button>
            <Collapse in={showDetails} sx={{ flexShrink: 0 }}>
                <Stack spacing={0.25}>
                    {DETAIL_FIELDS.map((field) => (
                        <DetailRow
                            key={field.key}
                            label={field.label}
                            value={
                                (field.formatted
                                    ? userSecurity?.record?.[field.key + FORMATTED_SUFFIX]
                                    : userSecurity?.record?.[field.key]) ?? ""
                            }
                        />
                    ))}
                </Stack>

                <Divider />

                <OrgContext />
            </Collapse>

            <Tabs
                value={activeTab}
                onChange={(event, value) => {
                    setActiveTab(value);
                    // The comparison needs the height that the details take.
                    if (value === 2) setShowDetails(false);
                }}
                sx={{
                    minHeight: 36,
                    [`& .${tabClasses.root}`]: { minHeight: 36, py: 0, fontSize: "0.75rem" }
                }}>
                <Tab label="Roles & Teams" />
                <Tab label={`Privileges (${privileges.length})`} />
                <Tab label="Compare" />
                <Tab label="Settings" />
            </Tabs>

            {activeTab === 0 && (
                <Box flexGrow={1} minHeight={0} sx={{ overflowY: "auto" }}>
                    {userSecurity && <RolesDisplayList user={userSecurity.user} interactive />}
                    <List
                        dense
                        subheader={
                            <>
                                <b>Teams</b>:
                            </>
                        }
                        sx={{ fontSize: "1.15em" }}>
                        {userSecurity?.teams.map((team) => (
                            <ListItem
                                key={team.teamid}
                                sx={{ display: "list-item", pt: 0, pb: 0 }}
                                secondaryAction={
                                    <OpenRecordButton
                                        entityName="team"
                                        recordId={team.teamid}
                                        tooltip="Open team"
                                    />
                                }>
                                <ListItemText primary={team.name} />
                            </ListItem>
                        ))}
                    </List>
                </Box>
            )}

            {activeTab === 1 && (
                <>
                    <FilterInput fullWidth returnFilterInput={returnFilterInput} placeholder="Filter privileges" />

                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <Typography variant="caption" sx={{ opacity: 0.75 }}>
                            A team grant applies from the business unit of the team.
                        </Typography>
                        <TooltipInfo title={DEPTH_CAVEAT} placement="left" arrow maxWidth={400}>
                            <InfoOutlinedIcon fontSize="small" />
                        </TooltipInfo>
                    </Stack>

                    {privilegesError && (
                        <Typography variant="caption" color="error">
                            {privilegesError}
                        </Typography>
                    )}

                    <Box flexGrow={1} minHeight={0}>
                        <DataGrid
                            rows={filteredPrivileges}
                            columns={PRIVILEGE_COLUMNS}
                            getRowId={(row) => row.privilegeId}
                            loading={isPrivilegesFetching}
                            initialState={{
                                pagination: { paginationModel: { pageSize: -1 } },
                                columns: { columnVisibilityModel: { table: false } }
                            }}
                            rowHeight={32}
                            columnHeaderHeight={36}
                            disableRowSelectionOnClick
                            hideFooter
                            sx={{
                                [`& .${gridClasses.cell}`]: { display: "flex", alignItems: "center" }
                            }}
                            slots={{
                                toolbar: PrivilegeToolbar,
                                noRowsOverlay: CustomNoRowsOverlay,
                                loadingOverlay: CustomLoadingOverlay
                            }}
                        />
                    </Box>
                </>
            )}

            {activeTab === 2 && (
                <CompareUsers
                    userSecurity={userSecurity}
                    privileges={privileges}
                    isFetching={isPrivilegesFetching}
                    error={privilegesError}
                />
            )}

            {activeTab === 3 && <UserSettings userId={selectedUserId} isSelf={isSelf} />}
        </Stack>
    );
});

const UserSecurityContainer = forwardRef<ProcessRef, ProcessProps>(function UserSecurityContainer(
    props: ProcessProps,
    ref
) {
    return (
        <SnackbarProvider dense maxSnack={3} Components={{ detailsFile: DetailsSnackbar }}>
            <UserSecurity ref={ref} {...props} />
        </SnackbarProvider>
    );
});

export default UserSecurityProcess;
