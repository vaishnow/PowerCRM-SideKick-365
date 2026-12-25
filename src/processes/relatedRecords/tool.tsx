import { ThemeProvider } from "@emotion/react";
import SubdirectoryArrowRightIcon from "@mui/icons-material/SubdirectoryArrowRight";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import { createTheme } from "@mui/material/styles";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { ConfirmProvider, useConfirm } from "material-ui-confirm";
import { useSnackbar } from "notistack";
import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHover } from "usehooks-ts";

import DontShowInfo from "../../utils/components/DontShowInfo";
import FilterInput from "../../utils/components/FilterInput";
import RecordContextualMenu from "../../utils/components/RecordContextualMenu";
import RecordSearchBar from "../../utils/components/RecordSearchBar";
import RecordSelector from "../../utils/components/RecordSelector";
import TooltipInfo from "../../utils/components/TooltipInfo";
import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { debugLog, formatId, GetPrimaryNameAttribute } from "../../utils/global/common";
import { useCurrentRecord } from "../../utils/hooks/use/useCurrentRecord";
import { RetrieveActivityTables } from "../../utils/hooks/XrmApi/RetrieveActivityTables";
import { RetrieveAttributes } from "../../utils/hooks/XrmApi/RetrieveAttributes";
import { RetrievePrimaryNameAttribute } from "../../utils/hooks/XrmApi/RetrievePrimaryNameAttribute";
import { RetrieveRelatedRecords } from "../../utils/hooks/XrmApi/RetrieveRelatedRecords";
import { RetrieveRelationShipManyToMany } from "../../utils/hooks/XrmApi/RetrieveRelationShipManyToMany";
import { RetrieveRelationShipManyToOne } from "../../utils/hooks/XrmApi/RetrieveRelationShipManyToOne";
import { RetrieveRelationShipOneToMany } from "../../utils/hooks/XrmApi/RetrieveRelationShipOneToMany";
import type { LookupValue } from "../../utils/types/LookupValue";
import {
    RelationshipType,
    type RelatedRecordRequest,
    type RelationShipMetadata,
    type RelationShipMetadataManyToMany,
    type RelationShipMetadataOneToMany
} from "../../utils/types/requestsType";
import { linkRecord, unlinkRecord } from "./linkRecords";

const theme = createTheme({
    components: {
        MuiTypography: {
            styleOverrides: {
                root: {
                    fontSize: "0.85rem",
                    lineHeight: "1"
                }
            }
        }
    }
});

const RELATIONSHIP_KINDS = ["Custom", "Standard", "Activities", "Notes"];

class RelatedRecordsProcess extends ProcessButton {
    static id = "relatedRecords";
    constructor() {
        super("relatedRecords");
        this.process = RelatedRecordsContainer;
    }
}

const RelatedRecordsContainer = forwardRef<ProcessRef, ProcessProps>(function RelatedRecordsContainer(props, ref) {
    return (
        <ConfirmProvider>
            <RelatedRecords ref={ref} {...props} />
        </ConfirmProvider>
    );
});

const RelatedRecords = forwardRef<ProcessRef, ProcessProps>(function RelatedRecords(props: ProcessProps, ref) {
    const { entityName: currentEntityName, recordId: currentRecordId, isEntityRecord } = useCurrentRecord();

    const [loading, setLoading] = useState<boolean>(true);

    const [entityName, _setEntityName] = useState<string>(currentEntityName ?? "");
    const [recordId, setRecordId] = useState<string[]>([currentRecordId ?? ""]);

    const [filter, setFilter] = useState<string>("");
    const [kinds, setKinds] = useState<string[]>([]);
    const [hideEmpty, setHideEmpty] = useState<boolean>(false);
    const activityTables = RetrieveActivityTables();

    const firstRecordId = useMemo(() => recordId.at(0) ?? "", [recordId]);

    const resetRecord = useCallback(() => {
        _setEntityName(currentEntityName ?? "");
        setRecordId([]);
        setTimeout(() => {
            setRecordId([currentRecordId ?? ""]);
        }, 100);
    }, [currentEntityName, currentRecordId, _setEntityName, setRecordId]);

    useEffect(() => {
        if (loading) {
            if (currentEntityName && currentRecordId) {
                resetRecord();
                setLoading(false);
            }
        }
    }, [currentEntityName, currentRecordId, loading, resetRecord]);

    const setEntityName = useCallback((newValue: string) => {
        _setEntityName(newValue);
        setLoading(false);
    }, []);

    const [manyToMany, isManyToManyFetching] = RetrieveRelationShipManyToMany(entityName);
    const [oneToMany, isOneToManyFetching] = RetrieveRelationShipOneToMany(entityName);
    const [manyToOne, isManyToOneFetching] = RetrieveRelationShipManyToOne(entityName);

    return (
        <ThemeProvider theme={theme}>
            <Stack spacing={0.5} height="calc(100% - 10px)" padding="10px" pr={0} alignItems="center" overflow="scroll">
                <DontShowInfo storageName={`${props.id}-maininfo`}>
                    <Typography variant="body2" fontSize="unset" lineHeight="unset">
                        Click on a record row to open the main form in a dialog.
                    </Typography>
                    <Typography variant="body2" fontSize="unset" lineHeight="unset">
                        By right-clicking, you can access a context menu that allows you to open the record in a new
                        tab.
                    </Typography>
                    <Typography variant="body2" fontSize="unset" lineHeight="unset">
                        In Many To Many and One To Many, open a relationship to add records to it or remove the
                        selected ones. Removing only unlinks them, no record is deleted. One To Many also has New, to
                        create a record that is already linked.
                    </Typography>
                </DontShowInfo>

                <Stack direction="column" spacing={1} pt={1} pb={0.5}>
                    <RecordSearchBar
                        entityName={entityName}
                        recordIds={recordId}
                        setEntityName={setEntityName}
                        setRecordIds={setRecordId}
                        reset={resetRecord}
                        theme={theme}
                    />
                    <FilterInput
                        fullWidth
                        placeholder="Search by relationship, table or column"
                        returnFilterInput={setFilter}
                    />
                    <Stack direction="row" spacing={1} alignItems="center">
                        <ToggleButtonGroup
                            size="small"
                            value={kinds}
                            onChange={(_, value) => setKinds(value)}
                            aria-label="Relationship types to show, all when none is selected">
                            {RELATIONSHIP_KINDS.map((kind) => (
                                <ToggleButton key={kind} value={kind}>
                                    {kind}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                        <FormControlLabel
                            control={
                                <Checkbox
                                    size="small"
                                    checked={hideEmpty}
                                    onChange={(_, checked) => setHideEmpty(checked)}
                                />
                            }
                            label="Hide empty"
                        />
                    </Stack>
                </Stack>

                {!isManyToManyFetching && (
                    <RelationShipList
                        title="Many To Many"
                        relationShipMetadata={manyToMany}
                        key={"manytomany"}
                        entityName={entityName}
                        recordId={firstRecordId}
                        filter={filter}
                        kinds={kinds}
                        hideEmpty={hideEmpty}
                        activityTables={activityTables}
                    />
                )}

                {!isOneToManyFetching && (
                    <RelationShipList
                        title="One To Many"
                        relationShipMetadata={oneToMany}
                        key={"oneToMany"}
                        entityName={entityName}
                        recordId={firstRecordId}
                        filter={filter}
                        kinds={kinds}
                        hideEmpty={hideEmpty}
                        activityTables={activityTables}
                    />
                )}

                {!isManyToOneFetching && (
                    <RelationShipList
                        title="Many To One"
                        relationShipMetadata={manyToOne}
                        key={"manyToOne"}
                        entityName={entityName}
                        recordId={firstRecordId}
                        filter={filter}
                        kinds={kinds}
                        hideEmpty={hideEmpty}
                        activityTables={activityTables}
                    />
                )}
            </Stack>
        </ThemeProvider>
    );
});

interface RelationShipListProps<T extends RelationShipMetadata> {
    title: string;
    relationShipMetadata: T[];
    entityName: string;
    recordId: string;
    filter: string;
    kinds: string[];
    hideEmpty: boolean;
    activityTables: string[];
}
function RelationShipList<T extends RelationShipMetadata>(props: RelationShipListProps<T>) {
    const {
        relationShipMetadata: relationShipMetadataList,
        title,
        entityName,
        recordId,
        filter,
        kinds,
        hideEmpty,
        activityTables
    } = props;

    const [open, setOpen] = useState(false);
    const [sortArray, setSortArray] = useState<(number | undefined)[]>([]);

    const saveSorting = useCallback(
        (index: number, numberOfItem: number) => {
            setSortArray((prev) => {
                const newSort = [...prev];
                newSort[index] = numberOfItem;
                return newSort;
            });
        },
        [setSortArray]
    );

    const handleClick = () => {
        setOpen((prev) => !prev);
    };

    const numberOfRelationshipChip = useRef(null);
    const numberOfRelationshipChipHovered = useHover(numberOfRelationshipChip);

    const numberOfRelationshipBig = useMemo(() => {
        if (!relationShipMetadataList) return "?";
        return relationShipMetadataList.length;
    }, [relationShipMetadataList]);

    const numberOfRelationshipSmall = useMemo(() => {
        if (!relationShipMetadataList) return "?";
        const max = 999;
        return relationShipMetadataList.length > max ? max + "+" : relationShipMetadataList.length;
    }, [relationShipMetadataList]);

    useEffect(() => {
        setSortArray(new Array(relationShipMetadataList.length).fill(-1));
    }, [relationShipMetadataList]);

    const relationShipItems = useMemo(
        () =>
            relationShipMetadataList.map((relationShip, index) => {
                return (
                    <RelationShipItem
                        key={relationShip.SchemaName}
                        relationShipMetadata={relationShip}
                        entityName={entityName}
                        recordId={recordId}
                        index={index}
                        sendContentToParent={saveSorting}
                        filter={filter}
                        kinds={kinds}
                        hideEmpty={hideEmpty}
                        activityTables={activityTables}
                    />
                );
            }),
        [relationShipMetadataList, entityName, recordId, saveSorting, filter, kinds, hideEmpty, activityTables]
    );

    return (
        <>
            <Divider variant="middle" flexItem />
            <List
                sx={{ width: "100%", bgcolor: "background.paper" }}
                component="nav"
                aria-labelledby="nested-list-subheader"
                subheader={
                    <ListItemButton component="div" id="nested-list-subheader" onClick={handleClick}>
                        <ListItemIcon>
                            <Chip
                                ref={numberOfRelationshipChip}
                                size="small"
                                label={
                                    numberOfRelationshipChipHovered
                                        ? numberOfRelationshipBig
                                        : numberOfRelationshipSmall
                                }
                            />
                        </ListItemIcon>
                        <ListItemText primary={title} />
                        {open ? <ExpandLess /> : <ExpandMore />}
                    </ListItemButton>
                }>
                <Collapse in={open} timeout="auto" unmountOnExit mountOnEnter>
                    {sortArray
                        .map((s, index) => ({ index: index, number: s }))
                        .sort((pA, pB) =>
                            pA.number !== undefined && pB.number !== undefined ? pB.number - pA.number : -1
                        )
                        .map((position) => relationShipItems[position.index])}
                </Collapse>
            </List>
        </>
    );
}

const sxTooltip: any = { p: "0px 16px" };

interface RelationShipItemProps {
    relationShipMetadata: RelationShipMetadata;
    entityName: string;
    recordId: string;
    index: number;
    sendContentToParent: (index: number, numberOfItem: number) => void;
    filter: string;
    kinds: string[];
    hideEmpty: boolean;
    activityTables: string[];
}
const RelationShipItem = React.memo((props: RelationShipItemProps) => {
    const { relationShipMetadata, entityName, filter, kinds, activityTables } = props;

    const relationShipFetchInfo = useMemo(() => {
        debugLog("relationShipFetchInfo", relationShipMetadata.SchemaName, relationShipMetadata.RelationshipType);
        switch (relationShipMetadata.RelationshipType) {
            case RelationshipType.ManyToManyRelationship:
                if (relationShipMetadata.Entity1LogicalName === entityName) {
                    return [
                        {
                            relationshipSchemaName: relationShipMetadata.SchemaName,
                            entityName: relationShipMetadata.Entity2LogicalName,
                            navigationPropertyName: relationShipMetadata.Entity1NavigationPropertyName
                        }
                    ];
                } else {
                    return [
                        {
                            relationshipSchemaName: relationShipMetadata.SchemaName,
                            entityName: relationShipMetadata.Entity1LogicalName,
                            navigationPropertyName: relationShipMetadata.Entity2NavigationPropertyName
                        }
                    ];
                }
            case RelationshipType.OneToManyRelationship:
                return [
                    {
                        relationshipSchemaName: relationShipMetadata.SchemaName,
                        entityName: relationShipMetadata.ReferencingEntity,
                        navigationPropertyName: relationShipMetadata.ReferencedEntityNavigationPropertyName
                    }
                ];
            case RelationshipType.ManyToOneRelationship:
                return [
                    {
                        relationshipSchemaName: relationShipMetadata.SchemaName,
                        entityName: relationShipMetadata.ReferencedEntity,
                        navigationPropertyName: relationShipMetadata.ReferencingEntityNavigationPropertyName
                    }
                ];
        }
    }, [entityName, relationShipMetadata]);

    const relatedEntityName = relationShipFetchInfo[0].entityName;
    const column =
        relationShipMetadata.RelationshipType === RelationshipType.ManyToManyRelationship
            ? relationShipMetadata.IntersectEntityName
            : relationShipMetadata.ReferencingAttribute;

    let kind = relationShipMetadata.IsCustomRelationship ? "Custom" : "Standard";
    if (activityTables.includes(relatedEntityName)) kind = "Activities";
    else if (relatedEntityName === "annotation") kind = "Notes";

    const isMatching =
        (kinds.length === 0 || kinds.includes(kind)) &&
        [relationShipMetadata.SchemaName, relatedEntityName, column].some((text) =>
            text?.toLowerCase().includes(filter.toLowerCase())
        );

    // Mounted, and so fetched, from the first match on. Then kept, so filtering does not lose what is selected.
    const wasMatching = useRef(false);
    if (isMatching) wasMatching.current = true;
    if (!wasMatching.current) return null;

    return (
        <LoadedRelationShipItem
            {...props}
            relationShipFetchInfo={relationShipFetchInfo}
            details={`${relatedEntityName} - ${column}`}
            isMatching={isMatching}
        />
    );
});

interface LoadedRelationShipItemProps extends RelationShipItemProps {
    relationShipFetchInfo: RelatedRecordRequest[];
    details: string;
    isMatching: boolean;
}
const LoadedRelationShipItem = (props: LoadedRelationShipItemProps) => {
    const {
        relationShipMetadata,
        relationShipFetchInfo,
        entityName,
        recordId,
        sendContentToParent,
        index,
        hideEmpty,
        details,
        isMatching
    } = props;

    const [open, setOpen] = useState(false);

    const [refreshKey, setRefreshKey] = useState(0);
    const refresh = useCallback(() => setRefreshKey((prev) => prev + 1), []);
    const [relatedRecordsDict, isFetching] = RetrieveRelatedRecords(
        entityName,
        recordId,
        relationShipFetchInfo,
        refreshKey
    );

    const relatedRecords = useMemo(() => {
        return relatedRecordsDict[relationShipMetadata.SchemaName];
    }, [relatedRecordsDict, relationShipMetadata.SchemaName]);

    const numberOfRecordsChip = useRef(null);
    const numberOfRecordsChipHovered = useHover(numberOfRecordsChip);

    const numberOfRecordsBig = useMemo(() => {
        if (relatedRecords === undefined) return "?";
        return relatedRecords?.length ?? 0;
    }, [relatedRecords]);

    const numberOfRecordsSmall = useMemo(() => {
        if (relatedRecords === undefined) return "?";
        if (relatedRecords === null) return 0;
        return relatedRecords.length > 9 ? "9+" : relatedRecords.length;
    }, [relatedRecords]);

    useEffect(() => {
        sendContentToParent(index, relatedRecords?.length ?? -1);
    }, [relatedRecords, index, sendContentToParent]);

    const isEditable = relationShipMetadata.RelationshipType !== RelationshipType.ManyToOneRelationship;

    const handleClick = () => {
        setOpen((prev) => !prev);
    };

    const isVisible = isMatching && !(hideEmpty && numberOfRecordsBig === 0);

    return (
        <ListItem
            key={"relationshipitem" + relationShipMetadata.SchemaName}
            sx={{ p: 0, flexDirection: "column", alignItems: "stretch" }}>
            <TooltipInfo
                enterDelay={500}
                title={<RelatedRecordTooltip relationShipMetadata={relationShipMetadata} />}
                arrow
                placement="left"
                disableFocusListener
                maxWidth={false}>
                <ListItemButton onClick={handleClick} sx={{ display: isVisible ? "flex" : "none" }}>
                    <ListItemIcon>
                        <SubdirectoryArrowRightIcon />
                        <Chip
                            ref={numberOfRecordsChip}
                            size="small"
                            label={
                                isFetching ? (
                                    <CircularProgress disableShrink size={10} />
                                ) : numberOfRecordsChipHovered ? (
                                    numberOfRecordsBig
                                ) : (
                                    numberOfRecordsSmall
                                )
                            }
                            sx={{ height: "unset" }}
                        />
                    </ListItemIcon>
                    <ListItemText
                        primary={relationShipMetadata.SchemaName}
                        secondary={details}
                        title={relationShipMetadata.SchemaName}
                        primaryTypographyProps={{
                            overflow: "hidden",
                            textOverflow: "ellipsis"
                        }}
                    />
                    {numberOfRecordsBig !== "?" && (numberOfRecordsBig > 0 || isEditable) ? (
                        open ? (
                            <ExpandLess />
                        ) : (
                            <ExpandMore />
                        )
                    ) : null}
                </ListItemButton>
            </TooltipInfo>
            {
                <List component="div" disablePadding sx={{ display: isVisible ? "block" : "none" }}>
                    <Collapse in={open} timeout="auto" unmountOnExit mountOnEnter>
                        {isEditable
                            ? relatedRecords && (
                                  <RelatedRecordsEditor
                                      key={recordId}
                                      relationShipMetadata={relationShipMetadata}
                                      navigationPropertyName={relationShipFetchInfo[0].navigationPropertyName}
                                      relatedEntityName={relationShipFetchInfo[0].entityName}
                                      entityName={entityName}
                                      recordId={recordId}
                                      relatedRecords={relatedRecords}
                                      refresh={refresh}
                                  />
                              )
                            : relatedRecords?.map((relatedRecord) => {
                                  return (
                                      <RelatedRecordsItem
                                          entityName={relatedRecord.entityType}
                                          recordId={relatedRecord.id}
                                          key={relatedRecord.id}
                                      />
                                  );
                              })}
                    </Collapse>
                </List>
            }
        </ListItem>
    );
};

interface RelatedRecordsEditorProps {
    relationShipMetadata: RelationShipMetadataManyToMany | RelationShipMetadataOneToMany;
    navigationPropertyName: string;
    relatedEntityName: string;
    entityName: string;
    recordId: string;
    relatedRecords: LookupValue[];
    refresh: () => void;
}
function RelatedRecordsEditor(props: RelatedRecordsEditorProps) {
    const {
        relationShipMetadata,
        navigationPropertyName,
        relatedEntityName,
        entityName,
        recordId,
        relatedRecords,
        refresh
    } = props;

    const { enqueueSnackbar } = useSnackbar();
    const openConfirmDialog = useConfirm();

    const [idsToAdd, setIdsToAdd] = useState<string[]>([]);
    const [checkedIds, setCheckedIds] = useState<string[]>([]);

    const source = { entityName, recordId, navigationPropertyName };
    const lookupColumn =
        relationShipMetadata.RelationshipType === RelationshipType.OneToManyRelationship
            ? relationShipMetadata.ReferencingAttribute
            : null;

    const relatedIds = relatedRecords.map((r) => r.id);
    // A record can leave the list on a refresh while it is still checked.
    const selectedIds = relatedIds.filter((id) => checkedIds.includes(id));

    const toggleRecord = useCallback((id: string) => {
        setCheckedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
    }, []);

    /** Runs the action on one record after the other and returns the ids that failed. */
    const runOnRecords = async (ids: string[], done: "added" | "removed", action: (id: string) => Promise<void>) => {
        const failures: { id: string; error: any }[] = [];
        for (const [index, id] of ids.entries()) {
            Xrm.Utility.showProgressIndicator(`${relatedEntityName} ${index + 1} of ${ids.length}`);
            try {
                await action(id);
            } catch (error: any) {
                failures.push({ id, error });
                console.error(error.message);
            }
        }
        Xrm.Utility.closeProgressIndicator();
        refresh();

        if (ids.length > failures.length) {
            enqueueSnackbar(`${ids.length - failures.length} ${relatedEntityName} ${done}.`, { variant: "success" });
        }
        if (failures.length > 0) {
            enqueueSnackbar(`${failures.length} ${relatedEntityName} could not be ${done}.`, {
                variant: "detailsFile",
                detailsVariant: "error",
                persist: true,
                allowDownload: true,
                detailsNode: (
                    <div style={{ maxHeight: "30vh", overflowY: "auto" }}>
                        {failures.map(({ id, error }) => (
                            <Typography key={id} gutterBottom variant="caption" style={{ color: "#000", display: "block" }}>
                                {`${id}: (0x${error.errorCode?.toString(16)}) ${error.message}`}
                            </Typography>
                        ))}
                    </div>
                ),
                downloadButtonLabel: "Download log file",
                fileContent: JSON.stringify(
                    failures.map(({ id, error }) => ({ id, message: error.message, raw: error.raw }))
                ),
                fileName: "ErrorDetails.txt"
            });
        }
        return failures.map(({ id }) => id);
    };

    const addRecords = async () => {
        const newIds = idsToAdd.filter((id) => !relatedIds.includes(id));
        if (newIds.length === 0) {
            enqueueSnackbar("Already in this relationship, nothing to add.", { variant: "info" });
            setIdsToAdd([]);
            return;
        }
        if (lookupColumn) {
            const { confirmed } = await openConfirmDialog({
                title: `Add ${newIds.length} ${relatedEntityName}?`,
                description: `Sets ${lookupColumn} to this ${entityName}. Records that belong to another one are moved to this one.`,
                confirmationText: "Add",
                cancellationText: "Cancel"
            });
            if (!confirmed) return;
        }
        // Only the failed records stay picked, so adding again retries them alone.
        setIdsToAdd(await runOnRecords(newIds, "added", (id) => linkRecord(source, relatedEntityName, id)));
    };

    const removeRecords = async () => {
        const { confirmed } = await openConfirmDialog({
            title: `Remove ${selectedIds.length} ${relatedEntityName}?`,
            description: lookupColumn
                ? `Empties ${lookupColumn} on these records. The records are not deleted.`
                : "Only the link is removed. The records are not deleted.",
            confirmationText: "Remove",
            cancellationText: "Cancel"
        });
        if (!confirmed) return;
        setCheckedIds(await runOnRecords(selectedIds, "removed", (id) => unlinkRecord(source, id)));
    };

    const createRecord = async (relationship: RelationShipMetadataOneToMany) => {
        const lookupValue = `_${relationship.ReferencingAttribute}_value`;
        try {
            const nameAttribute = await GetPrimaryNameAttribute(entityName);
            const parent = await Xrm.WebApi.online.retrieveRecord(entityName, recordId, `?$select=${nameAttribute}`);
            const result: any = await Xrm.Navigation.navigateTo(
                {
                    pageType: "entityrecord",
                    entityName: relatedEntityName,
                    createFromEntity: { entityType: entityName, id: recordId, name: parent[nameAttribute] },
                    relationship: {
                        attributeName: relationship.ReferencingAttribute,
                        name: relationship.SchemaName,
                        navigationPropertyName: relationship.ReferencingEntityNavigationPropertyName,
                        relationshipType: 0,
                        roleType: 1
                    }
                } as any,
                {
                    target: 2,
                    height: { value: 80, unit: "%" },
                    width: { value: 70, unit: "%" },
                    position: 1
                }
            );
            for (const saved of result?.savedEntityReference ?? []) {
                const id = formatId(saved.id).toLowerCase();
                const created = await Xrm.WebApi.online.retrieveRecord(relatedEntityName, id, `?$select=${lookupValue}`);
                // The form does not prefill every kind of lookup. A parent chosen on the form is kept.
                if (!created[lookupValue]) await linkRecord(source, relatedEntityName, id);
            }
        } catch (error: any) {
            enqueueSnackbar(`Creating ${relatedEntityName} failed: ${error?.message ?? error}`, { variant: "error" });
        }
        refresh();
    };

    return (
        <>
            <Stack direction="row" spacing={0.5} pl={4} pr={2} pt={0.5}>
                <RecordSelector
                    entityname={relatedEntityName}
                    recordsIds={idsToAdd}
                    setRecordsIds={setIdsToAdd}
                    multiple
                    theme={theme}
                />
                <Button size="small" variant="outlined" disabled={idsToAdd.length === 0} onClick={addRecords}>
                    Add&nbsp;({idsToAdd.length})
                </Button>
                {relationShipMetadata.RelationshipType === RelationshipType.OneToManyRelationship && (
                    <Button
                        size="small"
                        variant="outlined"
                        title={`Create a ${relatedEntityName} linked to this record`}
                        onClick={() => createRecord(relationShipMetadata)}>
                        New
                    </Button>
                )}
            </Stack>
            {relatedIds.length > 0 && (
                <Stack direction="row" justifyContent="space-between" pl={4} pr={2} pt={0.5}>
                    <FormControlLabel
                        control={
                            <Checkbox
                                size="small"
                                checked={selectedIds.length === relatedIds.length}
                                indeterminate={selectedIds.length > 0 && selectedIds.length < relatedIds.length}
                                onChange={(_, checked) => setCheckedIds(checked ? relatedIds : [])}
                            />
                        }
                        label="Select all"
                    />
                    <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={selectedIds.length === 0}
                        onClick={removeRecords}>
                        Remove&nbsp;({selectedIds.length})
                    </Button>
                </Stack>
            )}
            {relatedRecords.map((relatedRecord) => (
                <RelatedRecordsItem
                    key={relatedRecord.id}
                    entityName={relatedRecord.entityType}
                    recordId={relatedRecord.id}
                    checked={selectedIds.includes(relatedRecord.id)}
                    onToggle={toggleRecord}
                />
            ))}
        </>
    );
}

interface RelatedRecordsItemProps {
    entityName: string;
    recordId: string;
    checked?: boolean;
    onToggle?: (recordId: string) => void;
}
const RelatedRecordsItem = React.memo((props: RelatedRecordsItemProps) => {
    const { entityName, recordId, checked, onToggle } = props;

    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

    const primaryNameAttribute = RetrievePrimaryNameAttribute(entityName);
    const [recordFetched, isFetching] = RetrieveAttributes(entityName, recordId, [primaryNameAttribute]);
    const displayName: string = useMemo(
        () => primaryNameAttribute && recordFetched[primaryNameAttribute],
        [recordFetched, primaryNameAttribute]
    );

    const handleOpenContextualMenu = (e: React.MouseEvent<HTMLDivElement>) => {
        setAnchorEl(e.currentTarget);
        e.preventDefault();
    };
    const handleCloseContextualMenu = () => {
        setAnchorEl(null);
    };

    const handleClick = () => {
        if (!entityName || !recordId) return;
        Xrm.Utility.showProgressIndicator(`Opening ${displayName} (${entityName}/${recordId})`);
        setTimeout(() => {
            Xrm.Utility.closeProgressIndicator();
        }, 1000);

        Xrm.Navigation.navigateTo(
            {
                pageType: "entityrecord",
                entityName: entityName,
                entityId: recordId
            },
            {
                target: 2,
                height: { value: 80, unit: "%" },
                width: { value: 70, unit: "%" },
                position: 1
            }
        );
    };

    return (
        <ListItem key={"relatedrecorditem" + recordId} sx={{ p: 0 }}>
            {onToggle && (
                <Checkbox
                    size="small"
                    sx={{ ml: 4 }}
                    checked={!!checked}
                    onChange={() => onToggle(recordId)}
                    inputProps={{ "aria-label": `Select ${displayName || recordId}` }}
                />
            )}
            <ListItemButton sx={{ pl: onToggle ? 0 : 4 }} onContextMenu={handleOpenContextualMenu} onClick={handleClick}>
                <ListItemText
                    primary={
                        <>
                            <b>{displayName || "No name"}</b> <i>({recordId})</i>
                        </>
                    }
                />
            </ListItemButton>
            <RecordContextualMenu
                anchorElement={anchorEl}
                entityName={entityName}
                recordId={recordId}
                open={!!anchorEl}
                onClose={handleCloseContextualMenu}
            />
        </ListItem>
    );
});

function RelatedRecordTooltipListItem(props: { title: string; content: string }) {
    return (
        <ListItem sx={sxTooltip}>
            <ListItemText>
                <Typography variant="body2">
                    <strong>{props.title}:</strong> <i>{"" + props.content}</i>
                </Typography>
            </ListItemText>
        </ListItem>
    );
}

interface RelatedRecordTooltipProps {
    relationShipMetadata: RelationShipMetadata;
}
function RelatedRecordTooltip(props: RelatedRecordTooltipProps) {
    const { relationShipMetadata } = props;

    const details = useMemo(() => {
        switch (relationShipMetadata.RelationshipType) {
            case RelationshipType.ManyToManyRelationship:
                return (
                    <>
                        <RelatedRecordTooltipListItem title="Entity1LogicalName" content={relationShipMetadata.Entity1LogicalName} />
                        <RelatedRecordTooltipListItem title="Entity1NavigationPropertyName" content={relationShipMetadata.Entity1NavigationPropertyName} />
                        <RelatedRecordTooltipListItem title="Entity1IntersectAttribute" content={relationShipMetadata.Entity1IntersectAttribute} />
                        <RelatedRecordTooltipListItem title="Entity2LogicalName" content={relationShipMetadata.Entity2LogicalName} />
                        <RelatedRecordTooltipListItem title="Entity2NavigationPropertyName" content={relationShipMetadata.Entity2NavigationPropertyName} />
                        <RelatedRecordTooltipListItem title="Entity2IntersectAttribute" content={relationShipMetadata.Entity2IntersectAttribute} />
                        <RelatedRecordTooltipListItem title="IntersectEntityName" content={relationShipMetadata.IntersectEntityName} />
                    </>
                );
            default:
                return (
                    <>
                        <RelatedRecordTooltipListItem title="ReferencedEntity" content={relationShipMetadata.ReferencedEntity} />
                        <RelatedRecordTooltipListItem title="ReferencedAttribute" content={relationShipMetadata.ReferencedAttribute} />
                        <RelatedRecordTooltipListItem title="ReferencedEntityNavigationPropertyName" content={relationShipMetadata.ReferencedEntityNavigationPropertyName} />
                        <RelatedRecordTooltipListItem title="ReferencingEntity" content={relationShipMetadata.ReferencingEntity} />
                        <RelatedRecordTooltipListItem title="ReferencingAttribute" content={relationShipMetadata.ReferencingAttribute} />
                        <RelatedRecordTooltipListItem title="ReferencingEntityNavigationPropertyName" content={relationShipMetadata.ReferencingEntityNavigationPropertyName} />
                        <Divider component="li" sx={{ my: 0.5, mb: 1 }} />
                        <ListItem sx={sxTooltip}>
                            <List
                                subheader={
                                    <Typography variant="body2">
                                        <strong>CascadeConfiguration:</strong>
                                    </Typography>
                                }>
                                <RelatedRecordTooltipListItem title="Archive" content={relationShipMetadata.CascadeConfiguration.Archive} />
                                <RelatedRecordTooltipListItem title="Assign" content={relationShipMetadata.CascadeConfiguration.Assign} />
                                <RelatedRecordTooltipListItem title="Delete" content={relationShipMetadata.CascadeConfiguration.Delete} />
                                <RelatedRecordTooltipListItem title="Merge" content={relationShipMetadata.CascadeConfiguration.Merge} />
                                <RelatedRecordTooltipListItem title="Reparent" content={relationShipMetadata.CascadeConfiguration.Reparent} />
                                <RelatedRecordTooltipListItem title="RollupView" content={relationShipMetadata.CascadeConfiguration.RollupView} />
                                <RelatedRecordTooltipListItem title="Share" content={relationShipMetadata.CascadeConfiguration.Share} />
                                <RelatedRecordTooltipListItem title="Unshare" content={relationShipMetadata.CascadeConfiguration.Unshare} />
                            </List>
                        </ListItem>
                    </>
                );
                break;
        }
    }, [relationShipMetadata]);

    return (
        <List
            sx={{ p: "0px 16px" }}
            subheader={
                <Typography variant="button">
                    <strong>{relationShipMetadata.SchemaName}</strong>
                </Typography>
            }>
            <ListItem sx={{ ...sxTooltip, mt: 0.5 }}>
                <ListItemText>
                    <Typography variant="body2">
                        <strong>IsCustomRelationship:</strong>{" "}
                        <i>{String(relationShipMetadata.IsCustomRelationship)}</i>
                    </Typography>
                </ListItemText>
            </ListItem>
            <ListItem sx={sxTooltip}>
                <ListItemText>
                    <Typography variant="body2">
                        <strong>IsValidForAdvancedFind:</strong>{" "}
                        <i>{String(relationShipMetadata.IsValidForAdvancedFind)}</i>
                    </Typography>
                </ListItemText>
            </ListItem>
            {details}
        </List>
    );
}

export default RelatedRecordsProcess;
