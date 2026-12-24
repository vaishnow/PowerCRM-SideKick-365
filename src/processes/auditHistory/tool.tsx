import CancelIcon from "@mui/icons-material/Cancel";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import { DataGrid, gridClasses, type GridColDef } from "@mui/x-data-grid";
import { SnackbarProvider } from "notistack";
import { DateTimePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { type Dayjs } from "dayjs";
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

import ButtonLinearProgress from "../../utils/components/ButtonLinearProgress";
import FilterInput from "../../utils/components/FilterInput";
import RecordSearchBar from "../../utils/components/RecordSearchBar";
import { CustomLoadingOverlay, CustomNoRowsOverlay } from "../../utils/components/MetadataBrowser/StyledDataGrid";
import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { getCurrentDynamics365DateTimeFormat, getRecordUrl } from "../../utils/global/common";
import { PROJECT_PREFIX } from "../../utils/global/var";
import useCopyWithSnack from "../../utils/hooks/use/useCopyWithSnack";
import { useCurrentRecord } from "../../utils/hooks/use/useCurrentRecord";
import { RetrieveRecordLookups } from "../../utils/hooks/XrmApi/RetrieveRecordLookups";
import { RetrieveRelationShipOneToMany } from "../../utils/hooks/XrmApi/RetrieveRelationShipOneToMany";
import { RetrieveSetName } from "../../utils/hooks/XrmApi/RetrieveSetName";
import { type AuditRow, type AuditSource } from "../../utils/types/AuditHistory";
import {
    AUDIT_PAGE_SIZE_DEFAULT,
    AUDIT_PAGE_SIZES,
    RetrieveAuditHistory
} from "../../utils/hooks/XrmApi/RetrieveAuditHistory";
import { RetrieveEntitiesAttributesDisplayName } from "../../utils/hooks/XrmApi/RetrieveEntitiesAttributesDisplayName";

class AuditHistoryProcess extends ProcessButton {
    static id = "audithistory";
    constructor() {
        super("audithistory");
        this.process = AuditHistory;
    }
}

/** chrome.storage is unreachable from the MAIN world, so the choice persists per org origin. */
const PAGE_SIZE_STORAGE_KEY = `${PROJECT_PREFIX}audithistory.pageSize`;

const DateTimeSx: SxProps<Theme> = {
    width: "100%",
    "& input": {
        padding: "8.5px 0px 8.5px 14px"
    },
    "& > div": {
        height: "37px"
    },
    "& label:not([data-shrink=true])": {
        transform: "translate(14px, 8px) scale(1)"
    }
};

/** A cell that opens the record it names in a new tab, and stays plain text without an id. */
function RecordLinkCell(props: { label: string; entityName: string; recordId: string }) {
    const { label, entityName, recordId } = props;

    if (!label || !recordId) {
        return <Typography variant="body2" noWrap>{label}</Typography>;
    }

    return (
        <Link
            href={getRecordUrl(entityName, recordId)}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            underline="hover"
            noWrap
            title={`${label}
(open in a new tab)`}>
            {label}
        </Link>
    );
}

/**
 * An old or new value. The hook fills the entity and id only for a lookup change, where changedata
 * named the target table in the value, so anything else renders as plain text.
 */
function ChangedValueCell(props: { label: string; entityName: string; recordId: string }) {
    const { label, entityName, recordId } = props;

    if (!entityName || !recordId) {
        return (
            <Typography variant="body2" noWrap>
                {label}
            </Typography>
        );
    }

    return <RecordLinkCell label={label} entityName={entityName} recordId={recordId} />;
}

/**
 * Wraps any cell: narrow columns cut the text, so the full text shows on hover, and a copy button
 * appears with it.
 */
function CopyableCell(props: { text: string; children: React.ReactNode }) {
    const { text, children } = props;
    const copy = useCopyWithSnack();

    return (
        <Stack
            direction="row"
            width="100%"
            minWidth={0}
            title={text}
            sx={{ "&:hover .audit-copy": { visibility: "visible" } }}>
            <Box flexGrow={1} minWidth={0} overflow="hidden">
                {children}
            </Box>
            {text && (
                <IconButton
                    className="audit-copy"
                    size="small"
                    title="Copy"
                    sx={{ visibility: "hidden", p: 0, ml: 0.5 }}
                    onClick={(event) => {
                        event.stopPropagation();
                        copy(text);
                    }}>
                    {/* Inline cursor: the host page stylesheet wins over the button's own. */}
                    <ContentCopyIcon sx={{ fontSize: 14 }} style={{ cursor: "pointer" }} />
                </IconButton>
            )}
        </Stack>
    );
}

/** An old or new value in the detail dialog: wraps instead of cutting, a lookup opens its record. */
function DetailValue(props: { label: string; entityName: string; recordId: string }) {
    const { label, entityName, recordId } = props;

    if (!entityName || !recordId) {
        return <>{label}</>;
    }

    return (
        <Link href={getRecordUrl(entityName, recordId)} target="_blank" rel="noopener noreferrer" underline="hover">
            {label}
        </Link>
    );
}

/**
 * One audit record on its own, as the out of the box audit detail shows it: who, when and what,
 * then every field it changed. The rows are the grid rows sharing one audit id.
 */
function AuditDetailDialog(props: {
    rows: AuditRow[];
    formatDate: (value: Date) => string;
    attributeLabel: (row: AuditRow) => string;
    onClose: () => void;
}) {
    const { rows, formatDate, attributeLabel, onClose } = props;
    const event = rows[0];

    return (
        <Dialog open={!!event} onClose={onClose} maxWidth="md" fullWidth>
            {event && (
                <>
                    <DialogTitle>Audit Detail</DialogTitle>
                    <DialogContent dividers>
                        <Table size="small" sx={{ mb: 2, "& td": { border: 0, py: 0.25 } }}>
                            <TableBody>
                                {[
                                    ["Changed Date", formatDate(event.date)],
                                    [
                                        "Changed By",
                                        <DetailValue label={event.user} entityName="systemuser" recordId={event.userId} />
                                    ],
                                    ["Event", event.action],
                                    ["Operation", event.operation],
                                    [
                                        "Record",
                                        <DetailValue
                                            label={`${event.sourceEntityName} ${event.sourceRecordId}`}
                                            entityName={event.sourceEntityName}
                                            recordId={event.sourceRecordId}
                                        />
                                    ],
                                    ...(event.callingUser
                                        ? [
                                              [
                                                  "Calling User",
                                                  <DetailValue
                                                      label={event.callingUser}
                                                      entityName="systemuser"
                                                      recordId={event.callingUserId}
                                                  />
                                              ]
                                          ]
                                        : [])
                                ].map(([label, value]) => (
                                    <TableRow key={label as string}>
                                        <TableCell sx={{ width: 140, fontWeight: "bold" }}>{label}</TableCell>
                                        <TableCell>{value}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        {event.attribute ? (
                            <Table size="small" sx={{ "& td": { wordBreak: "break-word", verticalAlign: "top" } }}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: "bold" }}>Field Name</TableCell>
                                        <TableCell sx={{ fontWeight: "bold" }}>Old Value</TableCell>
                                        <TableCell sx={{ fontWeight: "bold" }}>New Value</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {rows.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell sx={{ width: "25%" }}>{attributeLabel(row)}</TableCell>
                                            <TableCell>
                                                <DetailValue label={row.oldValue} entityName={row.oldEntity} recordId={row.oldId} />
                                            </TableCell>
                                            <TableCell>
                                                <DetailValue label={row.newValue} entityName={row.newEntity} recordId={row.newId} />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <Typography variant="body2">This event changed no field.</Typography>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={onClose}>Close</Button>
                    </DialogActions>
                </>
            )}
        </Dialog>
    );
}

/** Every column renders through CopyableCell, around its own renderCell or plain text. */
const withCopy = (column: GridColDef): GridColDef => ({
    ...column,
    renderCell: (params) => (
        <CopyableCell text={String(params.formattedValue ?? "")}>
            {column.renderCell?.(params) ?? (
                <Typography variant="body2" noWrap>
                    {params.formattedValue}
                </Typography>
            )}
        </CopyableCell>
    )
});

/**
 * Event level cells are merged down the attribute rows of one audit record. Spanning on the audit
 * id rather than the displayed value keeps two consecutive events apart even when the same user
 * ran the same action twice, while sorting and filtering still see the real value.
 */
const spanByEvent = (value: any, row: AuditRow) => row.auditid;

/**
 * Attribute and values differ on every row: spanning them on their value would merge two
 * unrelated changes that happen to show the same text.
 */
const spanNever = (value: any, row: AuditRow) => row.id;

/** Row tints telling the sources apart, in the order they were added. */
// Six hues kept far apart on the wheel, so neighbouring sources never read as the same colour.
const SOURCE_TINTS = ["#d32f2f", "#ed6c02", "#2e7d32", "#0097a7", "#1976d2", "#9c27b0"];

/**
 * One row class per tint, set by getRowClassName. The solid left stripe does the identifying -
 * a wash alone has to stay too faint to keep the text readable to be noticed at a glance.
 */
const SOURCE_ROWS_SX: Record<string, object> = Object.fromEntries(
    SOURCE_TINTS.map((tint, index) => [
        `& .audit-source-${index}`,
        {
            boxShadow: `inset 4px 0 0 ${tint}`,
            bgcolor: alpha(tint, 0.13),
            "&:hover": { bgcolor: alpha(tint, 0.24) }
        }
    ])
);

const sourceKey = (source: AuditSource) => `${source.entityName}|${source.recordId}`;
const rowSourceKey = (row: AuditRow) => `${row.sourceEntityName}|${row.sourceRecordId}`;

/** Date width and format, and the attribute label, depend on settings: see `columns`. */
const COLUMNS: GridColDef[] = [
    { field: "date", headerName: "Date", type: "dateTime", rowSpanValueGetter: spanByEvent },
    {
        field: "user",
        headerName: "User",
        width: 130,
        rowSpanValueGetter: spanByEvent,
        renderCell: (params) => (
            <RecordLinkCell label={params.value} entityName="systemuser" recordId={params.row.userId} />
        )
    },
    { field: "action", headerName: "Action", width: 100, rowSpanValueGetter: spanByEvent },
    { field: "attribute", headerName: "Attribute", width: 160, rowSpanValueGetter: spanNever },
    {
        field: "oldValue",
        headerName: "Old Value",
        flex: 1,
        minWidth: 120,
        rowSpanValueGetter: spanNever,
        renderCell: (params) => (
            <ChangedValueCell
                label={params.value}
                entityName={params.row.oldEntity}
                recordId={params.row.oldId}
            />
        )
    },
    {
        field: "newValue",
        headerName: "New Value",
        flex: 1,
        minWidth: 120,
        rowSpanValueGetter: spanNever,
        renderCell: (params) => (
            <ChangedValueCell
                label={params.value}
                entityName={params.row.newEntity}
                recordId={params.row.newId}
            />
        )
    },
    { field: "operation", headerName: "Operation", width: 100, rowSpanValueGetter: spanByEvent },
    { field: "attributeMask", headerName: "Attribute Mask", width: 140, rowSpanValueGetter: spanByEvent },
    { field: "changeData", headerName: "Change Data", width: 300, rowSpanValueGetter: spanByEvent },
    {
        field: "callingUser",
        headerName: "Calling User",
        width: 130,
        rowSpanValueGetter: spanByEvent,
        renderCell: (params) => (
            <RecordLinkCell label={params.value} entityName="systemuser" recordId={params.row.callingUserId} />
        )
    },
    {
        field: "userAdditionalInfo",
        headerName: "User Additional Info",
        width: 180,
        rowSpanValueGetter: spanByEvent
    },
    { field: "objectTypeCode", headerName: "Object Type", width: 120, rowSpanValueGetter: spanByEvent },
    { field: "transactionId", headerName: "Transaction Id", width: 280, rowSpanValueGetter: spanByEvent },
    { field: "auditid", headerName: "Audit Id", width: 280, rowSpanValueGetter: spanByEvent }
];

/** The raw audit columns: available from the grid's column menu, off by default. */
const HIDDEN_COLUMNS = {
    operation: false,
    attributeMask: false,
    changeData: false,
    callingUser: false,
    userAdditionalInfo: false,
    objectTypeCode: false,
    transactionId: false,
    auditid: false
};

const AuditHistory = forwardRef<ProcessRef, ProcessProps>(function AuditHistory(props: ProcessProps, ref) {
    const { entityName: currentEntityName, recordId: currentRecordId } = useCurrentRecord();
    const [entityName, setEntityName] = useState<string>(currentEntityName ?? "");
    const [recordIds, setRecordIds] = useState<string[]>(currentRecordId ? [currentRecordId] : []);

    // The record open in the form is the starting point, and follows navigation until something
    // else is picked in the search bar.
    useEffect(() => {
        if (currentEntityName) setEntityName(currentEntityName);
    }, [currentEntityName]);
    useEffect(() => {
        if (currentRecordId) setRecordIds([currentRecordId]);
    }, [currentRecordId]);

    const recordId = recordIds.at(0);

    // Records added to view together. The one in the search bar is viewed with them until added
    // itself, so the single record flow stays as it was.
    const [addedSources, setAddedSources] = useState<AuditSource[]>([]);

    // Shortcuts off the record open in the form, not the staged search selection.
    const currentSetName = RetrieveSetName(currentEntityName ?? "");
    const [recordLookups, isFetchingLookups] = RetrieveRecordLookups(currentSetName, currentRecordId);
    const [relatedAnchor, setRelatedAnchor] = useState<null | HTMLElement>(null);

    const [oneToMany] = RetrieveRelationShipOneToMany(currentEntityName ?? "");
    const [relatedOnly, setRelatedOnly] = useState<boolean>(true);
    // Lookups on the searched entity that point back at the current record. Several can exist,
    // e.g. a primary and a secondary contact on the same table.
    const relatedFilter = useMemo(() => {
        if (!entityName || !currentRecordId) return undefined;
        const attributes = oneToMany
            .filter((relationship) => relationship.ReferencingEntity === entityName)
            .map((relationship) => relationship.ReferencingAttribute);
        if (!attributes.length) return undefined;
        return attributes.map((attribute) => `_${attribute}_value eq ${currentRecordId}`).join(" or ");
    }, [oneToMany, entityName, currentRecordId]);
    const isSelectedAdded = addedSources.some((added) => sourceKey(added) === `${entityName}|${recordId}`);
    const sources = useMemo(
        () => (entityName && recordId && !isSelectedAdded ? [...addedSources, { entityName, recordId }] : addedSources),
        [addedSources, entityName, recordId, isSelectedAdded]
    );
    const sourcesKey = sources.map(sourceKey).join(",");
    const singleSource = sources.length <= 1;

    const [pageSize, setPageSize] = useLocalStorage<number>(PAGE_SIZE_STORAGE_KEY, AUDIT_PAGE_SIZE_DEFAULT);
    const [page, setPage] = useState<number>(0);
    const [rows, isFetching, error, refresh, hasMore] = RetrieveAuditHistory(sources, page, pageSize);

    useEffect(() => {
        setPage(0);
        setFields([]);
    }, [sourcesKey, pageSize]);

    // A record of the previous entity cannot be audited under the new one.
    const onEntityChange = useCallback((name: string) => {
        setEntityName(name);
        setRecordIds([]);
    }, []);

    const reset = useCallback(() => {
        setEntityName(currentEntityName ?? "");
        setRecordIds(currentRecordId ? [currentRecordId] : []);
    }, [currentEntityName, currentRecordId]);

    const [filter, setFilter] = useState<string>("");
    const [fields, setFields] = useState<string[]>([]);
    const [filterDateMin, setFilterDateMin] = useState<Dayjs | null>(null);
    const [filterDateMax, setFilterDateMax] = useState<Dayjs | null>(null);

    const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
    const [showDisplayNames, setShowDisplayNames] = useState<boolean>(false);
    const [appTimeZone, setAppTimeZone] = useState<boolean>(true);

    const dateTimeFormat = useMemo(() => getCurrentDynamics365DateTimeFormat(), []);
    const appOffset = useMemo(() => Xrm.Utility.getGlobalContext().userSettings.getTimeZoneOffsetMinutes(), []);

    const displayNames = RetrieveEntitiesAttributesDisplayName(
        showDisplayNames
            ? [
                  ...new Set(
                      rows.filter((row) => row.attribute).map((row) => `${row.sourceEntityName}.${row.attribute}`)
                  )
              ]
            : []
    );
    const attributeLabel = useCallback(
        (row: AuditRow) =>
            (showDisplayNames && displayNames[`${row.sourceEntityName}.${row.attribute}`]) || row.attribute,
        [showDisplayNames, displayNames]
    );

    // Only fields that actually changed in the loaded rows are offered: an option matching nothing
    // is not worth showing. Events with no attribute detail contribute an empty name.
    const fieldOptions = useMemo(
        () => [...new Set(rows.map((row) => row.attribute))].filter(Boolean).sort(),
        [rows]
    );
    // shortcut: a logical name shared by several viewed entities shows the first entity's label.
    const fieldOptionLabels = useMemo(() => {
        const labels: Record<string, string> = {};
        rows.forEach((row) => (labels[row.attribute] ??= attributeLabel(row)));
        return labels;
    }, [rows, attributeLabel]);

    // dayjs renders a Date in the browser zone, so landing on the D365 wall clock means moving the
    // instant by both offsets.
    // shortcut: getTimeZoneOffsetMinutes is the offset now, so rows from before a daylight-saving
    // change render an hour off. Upgrade to the createdon FormattedValue if that starts to matter.
    const formatDate = useCallback(
        (value: Date) =>
            value &&
            dayjs(
                appTimeZone ? new Date(value.getTime() + (appOffset + value.getTimezoneOffset()) * 60000) : value
            ).format(dateTimeFormat.ShortDateTimeSecondsPattern),
        [dateTimeFormat, appTimeZone, appOffset]
    );

    const [detailAuditId, setDetailAuditId] = useState<string | null>(null);
    const detailRows = useMemo(
        () => (detailAuditId ? rows.filter((row) => row.auditid === detailAuditId) : []),
        [rows, detailAuditId]
    );

    const columns = useMemo<GridColDef[]>(
        () =>
            COLUMNS.map((column) => {
                if (column.field === "date") {
                    return {
                        ...column,
                        width: dateTimeFormat.is12hours ? 170 : 150,
                        valueFormatter: formatDate
                    };
                }
                if (column.field === "attribute") {
                    return { ...column, valueGetter: (value: string, row: AuditRow) => attributeLabel(row) };
                }
                return column;
            }).map(withCopy),
        [dateTimeFormat, attributeLabel, formatDate]
    );

    const sourceIndexes = useMemo(
        () => Object.fromEntries(sources.map((source, index) => [sourceKey(source), index])),
        [sources]
    );

    const rowsFiltered = useMemo(
        () =>
            rows.filter((row) => {
                const search = filter.toLowerCase();
                const textFilterResult =
                    !search ||
                    row.user.toLowerCase().includes(search) ||
                    row.action.toLowerCase().includes(search) ||
                    row.attribute.toLowerCase().includes(search) ||
                    attributeLabel(row).toLowerCase().includes(search) ||
                    row.oldValue.toLowerCase().includes(search) ||
                    row.newValue.toLowerCase().includes(search) ||
                    row.changeData.toLowerCase().includes(search);
                const fieldFilterResult = !fields.length || fields.includes(row.attribute);
                const dateFilterMin = !filterDateMin || dayjs(row.date) >= filterDateMin;
                const dateFilterMax = !filterDateMax || dayjs(row.date) <= filterDateMax;
                return textFilterResult && fieldFilterResult && dateFilterMin && dateFilterMax;
            }),
        [rows, filter, fields, filterDateMin, filterDateMax, attributeLabel]
    );

    return (
        <LocalizationProvider dateAdapter={AdapterDayjs}>
            <SnackbarProvider dense maxSnack={3}>
            <Stack
                direction="column"
                width="100%"
                height="100%"
                // Fixed rather than a dialog: the grid is not remounted, so its state survives.
                // The panel drawer is its own stacking context, so no z-index lifts this over the
                // extension's tool list: the 47px strip it takes on the right is left uncovered.
                sx={
                    isFullScreen
                        ? {
                              position: "fixed",
                              // Same area as a 100% wide panel: the Dynamics header would cover the buttons above this.
                              top: "3.43rem",
                              left: 0,
                              bottom: 0,
                              right: 47,
                              // Overrides width and height "100%", which would push the right side under that strip
                              // and the bottom out of the window.
                              width: "auto",
                              height: "auto",
                              zIndex: 1300,
                              bgcolor: "background.paper"
                          }
                        : undefined
                }>
                <Stack direction="column" p={1} spacing={0.5}>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <RecordSearchBar
                            entityName={entityName}
                            setEntityName={onEntityChange}
                            recordIds={recordIds}
                            setRecordIds={setRecordIds}
                            reset={reset}
                            extraFilter={relatedOnly ? relatedFilter : undefined}
                        />
                        <Button
                            variant="outlined"
                            title="View this record together with the ones already added"
                            disabled={!recordId || isSelectedAdded}
                            onClick={() => setAddedSources((previous) => [...previous, { entityName, recordId }])}>
                            Add
                        </Button>
                        <Button
                            variant="outlined"
                            title="Add a record this one links to"
                            disabled={isFetchingLookups || !recordLookups.length}
                            onClick={(event) => setRelatedAnchor(event.currentTarget)}>
                            Related
                        </Button>
                        <Menu
                            anchorEl={relatedAnchor}
                            open={!!relatedAnchor}
                            onClose={() => setRelatedAnchor(null)}>
                            {recordLookups.map((lookup) => {
                                const added = sources.some(
                                    (source) => sourceKey(source) === `${lookup.entityName}|${lookup.recordId}`
                                );
                                return (
                                    <MenuItem
                                        key={lookup.attribute}
                                        disabled={added}
                                        title={`${lookup.entityName} ${lookup.recordId}`}
                                        onClick={() => {
                                            setAddedSources((previous) => [
                                                ...previous,
                                                { entityName: lookup.entityName, recordId: lookup.recordId }
                                            ]);
                                            setRelatedAnchor(null);
                                        }}>
                                        <Typography variant="body2" sx={{ opacity: 0.75, mr: 1 }}>
                                            {lookup.attribute}
                                        </Typography>
                                        <Typography variant="body2">{lookup.name}</Typography>
                                    </MenuItem>
                                );
                            })}
                        </Menu>
                        <IconButton
                            size="small"
                            title={isFullScreen ? "Exit full screen" : "Full screen"}
                            onClick={() => setIsFullScreen((previous) => !previous)}>
                            {isFullScreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                        </IconButton>
                    </Stack>
                    {addedSources.length > 0 && (
                        <Stack direction="row" gap={0.5} flexWrap="wrap">
                            {sources.map((source, index) => {
                                const isAdded = addedSources.includes(source);
                                return (
                                    <Chip
                                        key={sourceKey(source)}
                                        size="small"
                                        label={`${source.entityName}: ${source.recordId.slice(0, 8)}`}
                                        title={`${source.entityName} ${source.recordId}${
                                            isAdded ? "" : " (selected, not added yet)"
                                        }`}
                                        variant={isAdded ? "filled" : "outlined"}
                                        sx={{
                                            bgcolor: alpha(SOURCE_TINTS[index % SOURCE_TINTS.length], 0.24),
                                            boxShadow: `inset 4px 0 0 ${SOURCE_TINTS[index % SOURCE_TINTS.length]}`,
                                            pl: 0.5
                                        }}
                                        deleteIcon={<CancelIcon style={{ cursor: "pointer" }} />}
                                        onDelete={
                                            isAdded
                                                ? () =>
                                                      setAddedSources((previous) =>
                                                          previous.filter((added) => added !== source)
                                                      )
                                                : undefined
                                        }
                                    />
                                );
                            })}
                        </Stack>
                    )}
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <Box width="28%">
                            <FilterInput fullWidth placeholder="Search in changes" returnFilterInput={setFilter} />
                        </Box>
                        <Autocomplete
                            multiple
                            size="small"
                            limitTags={1}
                            disableCloseOnSelect
                            options={fieldOptions}
                            getOptionLabel={(option) => fieldOptionLabels[option] ?? option}
                            value={fields}
                            onChange={(event, value) => setFields(value)}
                            sx={{ width: "36%" }}
                            // Chip already styles its delete icon with cursor: pointer, but a host
                            // page stylesheet wins over it. Inline beats both, as the cursor
                            // handling in RecordSelector does. The icon is the one Chip defaults to.
                            slotProps={{ chip: { deleteIcon: <CancelIcon style={{ cursor: "pointer" }} /> } }}
                            renderInput={(params) => (
                                <TextField {...params} placeholder={fields.length ? "" : "All fields"} />
                            )}
                        />
                        {relatedFilter && (
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        size="small"
                                        checked={relatedOnly}
                                        onChange={(event) => setRelatedOnly(event.target.checked)}
                                    />
                                }
                                label={<Typography variant="caption">Related only</Typography>}
                                title="List only records linking to the record open in the form"
                                sx={{ whiteSpace: "nowrap", mr: 0 }}
                            />
                        )}
                        <ToggleButtonGroup
                            exclusive
                            size="small"
                            value={showDisplayNames}
                            onChange={(event, value) => value !== null && setShowDisplayNames(value)}>
                            <ToggleButton value={false} title="Logical names">
                                Logical
                            </ToggleButton>
                            <ToggleButton value={true} title="Display names">
                                Display
                            </ToggleButton>
                        </ToggleButtonGroup>
                        <ToggleButtonGroup
                            exclusive
                            size="small"
                            value={appTimeZone}
                            onChange={(event, value) => value !== null && setAppTimeZone(value)}>
                            <ToggleButton value={true} title="Times in the Dynamics 365 user time zone, as the app shows them">
                                App
                            </ToggleButton>
                            <ToggleButton value={false} title="Times in this machine's time zone">
                                Local
                            </ToggleButton>
                        </ToggleButtonGroup>
                        <ButtonLinearProgress
                            variant="contained"
                            loading={isFetching}
                            onClick={refresh}
                            sx={{ whiteSpace: "nowrap", width: "16%" }}>
                            Refresh
                        </ButtonLinearProgress>
                    </Stack>
                    <Stack direction="row" spacing={0.5}>
                        <DateTimePicker
                            label="Minimum DateTime"
                            ampm={dateTimeFormat.is12hours}
                            format={dateTimeFormat.ShortDateTimeSecondsPattern}
                            views={["year", "month", "day", "hours", "minutes", "seconds"]}
                            onChange={setFilterDateMin}
                            value={filterDateMin}
                            sx={DateTimeSx}
                            slotProps={{
                                field: { clearable: true }
                            }}
                        />
                        <DateTimePicker
                            label="Maximum DateTime"
                            ampm={dateTimeFormat.is12hours}
                            format={dateTimeFormat.ShortDateTimeSecondsPattern}
                            views={["year", "month", "day", "hours", "minutes", "seconds"]}
                            onChange={setFilterDateMax}
                            value={filterDateMax}
                            sx={DateTimeSx}
                            slotProps={{
                                field: { clearable: true }
                            }}
                        />
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                        <TextField
                            select
                            size="small"
                            label="Audit records"
                            value={pageSize}
                            onChange={(event) => setPageSize(Number(event.target.value))}
                            sx={{ width: 130 }}>
                            {AUDIT_PAGE_SIZES.map((size) => (
                                <MenuItem key={size} value={size}>
                                    {size}
                                </MenuItem>
                            ))}
                        </TextField>

                        <Typography variant="caption" flexGrow={1} sx={{ opacity: 0.75 }}>
                            {sources.length
                                ? `${singleSource ? `Page ${page + 1}` : `${sources.length} records, newest ${pageSize} each`} - ${rowsFiltered.length}${
                                      rowsFiltered.length === rows.length ? "" : ` of ${rows.length}`
                                  } change rows`
                                : "Select an entity and a record."}
                        </Typography>

                        <IconButton
                            size="small"
                            title="Previous page"
                            disabled={page === 0 || isFetching || !singleSource}
                            onClick={() => setPage((previous) => previous - 1)}>
                            <ChevronLeftIcon />
                        </IconButton>
                        <IconButton
                            size="small"
                            title="Next page"
                            disabled={!hasMore || isFetching || !singleSource}
                            onClick={() => setPage((previous) => previous + 1)}>
                            <ChevronRightIcon />
                        </IconButton>
                    </Stack>
                    {error && (
                        <Typography variant="caption" color="error">
                            {error}
                        </Typography>
                    )}
                </Stack>

                <Box flexGrow={1} minHeight={0}>
                    <DataGrid
                        rows={rowsFiltered}
                        columns={columns}
                        getRowId={(row) => row.id}
                        loading={isFetching}
                        initialState={{
                            columns: { columnVisibilityModel: HIDDEN_COLUMNS },
                            pagination: { paginationModel: { pageSize: -1 } }
                        }}
                        rowHeight={32}
                        columnHeaderHeight={36}
                        disableRowSelectionOnClick
                        // Links and the copy button act on their own.
                        onRowClick={(params, event) => {
                            if (!(event.target as HTMLElement).closest("a, button")) {
                                setDetailAuditId(params.row.auditid);
                            }
                        }}
                        hideFooter
                        unstable_rowSpanning
                        getRowClassName={(params) =>
                            singleSource ? "" : `audit-source-${sourceIndexes[rowSourceKey(params.row)] % SOURCE_TINTS.length}`
                        }
                        sx={{
                            [`& .${gridClasses.cell}`]: { display: "flex", alignItems: "flex-start", pt: "6px" },
                            [`& .${gridClasses.row}`]: { cursor: "pointer" },
                            ...SOURCE_ROWS_SX
                        }}
                        slots={{
                            noRowsOverlay: CustomNoRowsOverlay,
                            loadingOverlay: CustomLoadingOverlay
                        }}
                    />
                </Box>
                <AuditDetailDialog
                    rows={detailRows}
                    formatDate={formatDate}
                    attributeLabel={attributeLabel}
                    onClose={() => setDetailAuditId(null)}
                />
            </Stack>
            </SnackbarProvider>
        </LocalizationProvider>
    );
});

export default AuditHistoryProcess;
