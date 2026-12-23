import BackspaceIcon from "@mui/icons-material/Backspace";
import DeleteIcon from "@mui/icons-material/Delete";
import RestoreIcon from "@mui/icons-material/Restore";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import SettingsIcon from "@mui/icons-material/Settings";
import Autocomplete, { createFilterOptions } from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import ButtonGroup from "@mui/material/ButtonGroup";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { createTheme, lighten, StyledEngineProvider, useTheme } from "@mui/material/styles";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ThemeProvider from "@mui/styles/ThemeProvider";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { ConfirmProvider, useConfirm } from "material-ui-confirm";
import { SnackbarProvider, useSnackbar } from "notistack";
import React, {
    forwardRef,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type Dispatch,
    type SetStateAction
} from "react";
import { useBoolean } from "usehooks-ts";

import DropDownButton from "../../utils/components/DropDownButton";
import { NoMaxWidthTooltip } from "../../utils/components/NoMaxWidthTooltip";
import RecordSearchBar from "../../utils/components/RecordSearchBar";
import RequestSettingsBar from "../../utils/components/RequestSettingsBar";
import SplitDropDownButtonGroup from "../../utils/components/SplitDropDownButtonGroup";
import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { debugLog, formatId, type StringKeys } from "../../utils/global/common";
import { useSpDevTools } from "../../utils/global/spContext";
import { useDictionnary } from "../../utils/hooks/use/useDictionnary";
import { useFormContextDocument } from "../../utils/hooks/use/useFormContextDocument";
import { RetrieveAttributes } from "../../utils/hooks/XrmApi/RetrieveAttributes";
import { RetrieveAttributesMetaData } from "../../utils/hooks/XrmApi/RetrieveAttributesMetaData";
import { RetrieveSetName } from "../../utils/hooks/XrmApi/RetrieveSetName";
import type { FormContext } from "../../utils/types/FormContext";
import { getReadableMSType, MSDateFormat, MSType, type AttributeMetadata } from "../../utils/types/requestsType";
import {
    BigIntNode,
    BooleanNode,
    DateTimeNode,
    DecimalNode,
    DoubleNode,
    GroupedPicklistNode,
    ImageNode,
    IntegerNode,
    LookupNode,
    MemoNode,
    MoneyNode,
    MultiplePicklistNode,
    PicklistNode,
    StringNode,
    type AttributeProps
} from "./nodes";
import { defaultWriteSettings, writeCreate, writeDelete, writeUpdate, type WriteSettings } from "./writeRecord";
import { useUpdateEffect } from "@custom-react-hooks/all";
import DetailsSnackbar from "~utils/components/DetailsSnackbar";
import { PROJECT_PREFIX } from "~utils/global/var";

class UpdateRecordProcess extends ProcessButton {
    static id = "updaterecord";
    constructor() {
        super("updaterecord");
        this.process = UpdateRecordContainer;
    }
}

const ROW_HEIGHT = 42.625;

const UpdateRecordContainer = forwardRef<ProcessRef, ProcessProps>(function UpdateRecordContainer(
    props: ProcessProps,
    ref
) {
    return (
        <StyledEngineProvider injectFirst>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
                <SnackbarProvider
                    dense
                    maxSnack={5}
                    Components={{
                        detailsFile: DetailsSnackbar
                    }}>
                    <ConfirmProvider>
                        <UpdateRecord ref={ref} {...props} />
                    </ConfirmProvider>
                </SnackbarProvider>
            </LocalizationProvider>
        </StyledEngineProvider>

    );
});

type AvailableModes = "update" | "create";

/** Reads Xrm.Page first: formContext can still be the one of the form the user just left. */
function getOpenRecord(formContext: FormContext) {
    const entity = Xrm.Page?.data?.entity ?? formContext?.data?.entity;
    return {
        isForm: !!entity,
        entityName: entity ? entity.getEntityName() : Xrm.Utility.getPageContext()?.input?.entityName,
        recordId: formatId(entity?.getId()?.toLowerCase() ?? "")
    };
}

const UpdateRecord = forwardRef<ProcessRef, ProcessProps>(function UpdateRecord(
    _props: ProcessProps,
    _ref
) {
    const { isDebug } = useSpDevTools();
    const { enqueueSnackbar } = useSnackbar();
    const openConfirmDialog = useConfirm();
    const { formContext } = useFormContextDocument();

    const [entityName, _setEntityname] = useState<string>(Xrm.Utility.getPageContext()?.input?.entityName);
    const [recordsIds, setRecordsIds] = useState<string[]>(
        formContext?.data?.entity ? [formatId(formContext.data?.entity?.getId()?.toLowerCase())] : []
    );

    const [filterAttribute, setFilterAttribute] = useState<string>("");
    const {
        dict: attributesValues,
        keys: attributesValueKeys,
        setValue: setAttributesValue,
        removeValue: removeAttributesValue,
        setDict: setAttributes
    } = useDictionnary({});
    const attributeToUpdateManager = useMemo(
        () => ({ setAttributesValue, removeAttributesValue }),
        [removeAttributesValue, setAttributesValue]
    );
    const { value: resetAttributes, toggle: toggleResetAttributes } = useBoolean(false);
    const { value: resetEntity, toggle: toggleResetEntity } = useBoolean(false);

    const [selectedMode, setSelectedMode] = useState<AvailableModes>("create");

    const [writeSettings, setWriteSettings] = useState<WriteSettings>(defaultWriteSettings);
    const setName = RetrieveSetName(entityName);

    const setEntityname = (entityname: string) => {
        setRecordsIds([]);
        _setEntityname(entityname);
    };

    // Once the user picks a record by hand, the tool stops following the open form until "Reset Record".
    const pickedByHand = useRef(false);
    const pickEntityname = useCallback((entityname: string) => {
        pickedByHand.current = true;
        setEntityname(entityname);
    }, []);
    const pickRecordsIds = useCallback((ids: SetStateAction<string[]>) => {
        pickedByHand.current = true;
        setRecordsIds(ids);
    }, []);

    const setCurrentRecord = useCallback(() => {
        pickedByHand.current = false;
        const { entityName, recordId } = getOpenRecord(formContext);
        if (!entityName) return;
        setEntityname(entityName);
        toggleResetAttributes();
        setTimeout(() => {
            setRecordsIds(recordId ? [recordId] : []);
        }, 100);
    }, [formContext, toggleResetAttributes]);

    useUpdateEffect(() => {
        setAttributes({});
        toggleResetEntity();
    }, [entityName]);

    const openRecord = getOpenRecord(formContext);
    useEffect(() => {
        // Coming back to the record already shown must not drop what was typed.
        const isShown = openRecord.entityName === entityName && openRecord.recordId === (recordsIds[0] ?? "");
        if (openRecord.isForm ? !pickedByHand.current && !isShown : !entityName) setCurrentRecord();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openRecord.isForm, openRecord.entityName, openRecord.recordId]);

    const hasInvalidValue = useCallback(() => {
        const invalid = attributesValueKeys.filter((key) => {
            const value = attributesValues[key];
            return typeof value === "number" && !Number.isFinite(value);
        });
        if (invalid.length === 0) return false;
        enqueueSnackbar(`Nothing was sent. Invalid value for: ${invalid.join(", ")}.`, { variant: "error" });
        return true;
    }, [attributesValueKeys, attributesValues, enqueueSnackbar]);

    const launchUpdate = useCallback(async () => {
        debugLog("Launch Update for", entityName, recordsIds, "with", attributesValues);

        if (recordsIds.length === 0) return;
        if (attributesValueKeys.length === 0) {
            enqueueSnackbar("No column was changed, nothing to update.", { variant: "info" });
            return;
        }
        if (hasInvalidValue()) return;

        const emptied = attributesValueKeys.filter((key) => attributesValues[key] === null);
        if (recordsIds.length > 1 || emptied.length > 0) {
            const written = attributesValueKeys.filter((key) => !emptied.includes(key));
            const names = (keys: string[]) => keys.map((key) => key.replace("@odata.bind", "")).join(", ");
            const { confirmed } = await openConfirmDialog({
                title: `Update ${recordsIds.length} ${entityName}?`,
                description: [
                    written.length > 0 && `Columns written: ${names(written)}.`,
                    emptied.length > 0 && `Columns emptied: ${names(emptied)}.`
                ]
                    .filter(Boolean)
                    .join(" "),
                confirmationText: "Update",
                cancellationText: "Cancel"
            });
            if (!confirmed) return;
        }

        const failures: { id: string; error: any }[] = [];
        for (const [index, recordid] of recordsIds.entries()) {
            Xrm.Utility.showProgressIndicator(`Updating ${entityName} ${index + 1} of ${recordsIds.length}`);
            try {
                await writeUpdate(entityName, setName, recordid, attributesValues, writeSettings);
            } catch (error: any) {
                failures.push({ id: recordid, error });
                console.error(error.message);
            }
        }
        Xrm.Utility.closeProgressIndicator();

        const updatedCount = recordsIds.length - failures.length;
        if (updatedCount > 0) {
            enqueueSnackbar(`${updatedCount} ${entityName} updated.`, { variant: "success" });
        }
        if (failures.length === 0) return;

        enqueueSnackbar(`Updating ${failures.length} ${entityName} has encountered an error.`, {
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
        // Only the failed records stay selected, so launching again retries them alone.
        setRecordsIds(failures.map(({ id }) => id));
    }, [
        attributesValueKeys,
        attributesValues,
        enqueueSnackbar,
        entityName,
        hasInvalidValue,
        openConfirmDialog,
        recordsIds,
        setName,
        writeSettings
    ]);

    const launchCreate = useCallback(() => {
        debugLog("Launch Create for", entityName, "with", attributesValues);

        if (attributesValueKeys.length === 0 || hasInvalidValue()) return;

        Xrm.Utility.showProgressIndicator("Creating " + entityName);
        writeCreate(entityName, setName, attributesValues, writeSettings).then(
            function success(result) {
                Xrm.Utility.closeProgressIndicator();
                setRecordsIds([result.id]);
                toggleResetAttributes();
                enqueueSnackbar(entityName + " " + result.id + " created.", { variant: "success" });
            },
            function (error) {
                Xrm.Utility.closeProgressIndicator();
                enqueueSnackbar("Creating " + entityName + " has encountered an error.", {
                    variant: "detailsFile",
                    detailsVariant: "error",
                    persist: true,
                    allowDownload: true,
                    detailsNode: (
                        <Typography gutterBottom variant="caption" style={{ color: "#000", display: "block" }}>
                            {`(0x${error.errorCode.toString(16)}) ${error.message}`}
                        </Typography>
                    ),
                    downloadButtonLabel: "Download log file",
                    fileContent: error.raw,
                    fileName: "ErrorDetails.txt"
                });

                console.error(error.message);
            }
        );
    }, [
        attributesValueKeys.length,
        attributesValues,
        enqueueSnackbar,
        entityName,
        hasInvalidValue,
        setName,
        toggleResetAttributes,
        writeSettings
    ]);

    const launchDelete = useCallback(async () => {
        debugLog("Launch Delete for", entityName, recordsIds);

        if (recordsIds.length === 0) return;

        const { confirmed } = await openConfirmDialog({
            title: `Delete ${recordsIds.length} ${entityName}?`,
            description: "This cannot be undone.",
            confirmationText: "Delete",
            confirmationButtonProps: { color: "error", variant: "contained" },
            cancellationText: "Cancel"
        });
        if (!confirmed) return;

        Xrm.Utility.showProgressIndicator(`Deleting ${recordsIds.length} ${entityName}`);

        recordsIds.forEach((recordid) => {
            writeDelete(entityName, setName, recordid, writeSettings).then(
                function success(_result) {
                    Xrm.Utility.closeProgressIndicator();
                    setRecordsIds((ids) => ids.filter((id) => id !== recordid));
                    enqueueSnackbar(entityName + " " + recordid + " deleted.", { variant: "success" });
                },
                function (error) {
                    Xrm.Utility.closeProgressIndicator();
                    enqueueSnackbar("Deleting " + entityName + " " + recordid + " has encountered an error.", {
                        variant: "detailsFile",
                        detailsVariant: "error",
                        persist: true,
                        allowDownload: true,
                        detailsNode: (
                            <Typography gutterBottom variant="caption" style={{ color: "#000", display: "block" }}>
                                {`(0x${error.errorCode.toString(16)}) ${error.message}`}
                            </Typography>
                        ),
                        downloadButtonLabel: "Download log file",
                        fileContent: error.raw,
                        fileName: "ErrorDetails.txt"
                    });

                    console.error(error.message);
                }
            );
        });
    }, [enqueueSnackbar, entityName, openConfirmDialog, recordsIds, setName, writeSettings]);

    return (
        <Stack spacing={0.5} width="-webkit-fill-available" padding="10px" height="calc(100% - 10px)">
            <NavTopBar
                setEntityname={pickEntityname}
                setRecordsIds={pickRecordsIds}
                setCurrentRecord={setCurrentRecord}
                launchUpdate={launchUpdate}
                launchCreate={launchCreate}
                launchDelete={launchDelete}
                setFilterAttribute={setFilterAttribute}
                entityname={entityName}
                recordsIds={recordsIds}
                setMode={(mode: AvailableModes) => setSelectedMode(mode)}
                writeSettings={writeSettings}
                setWriteSettings={setWriteSettings}
            />
            <Divider />
            <AttributesList
                entityname={entityName}
                recordsIds={recordsIds}
                filter={filterAttribute}
                resetEntity={resetEntity}
                resetAttributes={resetAttributes}
                attributeToUpdateManager={attributeToUpdateManager}
                mode={selectedMode}
            />
            {isDebug.value && (
                <>
                    <Divider />
                    <Typography maxHeight="19px">{entityName + " / " + recordsIds}</Typography>
                </>
            )}
        </Stack>
    );
});

const attributeMetadataTooltipGenerator = (attributeMetadata: AttributeMetadata) => (
    <>
        <Typography variant="button">
            <strong>{attributeMetadata.DisplayName}</strong>
        </Typography>
        <Typography variant="body2">
            <strong>LogicalName:</strong> {attributeMetadata.LogicalName}
        </Typography>
        <Typography variant="body2">
            <strong>Type:</strong> {getReadableMSType(attributeMetadata.MStype)}
        </Typography>
        {attributeMetadata.Parameters.Format && attributeMetadata.Parameters.Format !== MSDateFormat.None && (
            <Typography variant="body2">
                <strong>Format:</strong> {attributeMetadata.Parameters.Format}
            </Typography>
        )}
        {(attributeMetadata.Parameters.MaxLength || attributeMetadata.Parameters.MaxLength === 0) && (
            <Typography variant="body2">
                <strong>MaxLength:</strong> {attributeMetadata.Parameters.MaxLength}
            </Typography>
        )}
        {(attributeMetadata.Parameters.MaxValue || attributeMetadata.Parameters.MaxValue === 0) && (
            <Typography variant="body2">
                <strong>MaxValue:</strong> {attributeMetadata.Parameters.MaxValue}
            </Typography>
        )}
        {(attributeMetadata.Parameters.MinValue || attributeMetadata.Parameters.MinValue === 0) && (
            <Typography variant="body2">
                <strong>MinValue:</strong> {attributeMetadata.Parameters.MinValue}
            </Typography>
        )}
        {(attributeMetadata.Parameters.Precision || attributeMetadata.Parameters.Precision === 0) && (
            <Typography variant="body2">
                <strong>Precision:</strong> {attributeMetadata.Parameters.Precision}
            </Typography>
        )}
        {attributeMetadata.Parameters.Target && (
            <Typography variant="body2">
                <strong>Target:</strong> {attributeMetadata.Parameters.Target}
            </Typography>
        )}
    </>
);

type AttributesListProps = {
    entityname: string;
    recordsIds: string[];
    filter: string;
    resetEntity: boolean;
    resetAttributes: boolean;
    attributeToUpdateManager: {
        setAttributesValue: (key: string, value: any) => void;
        removeAttributesValue: (key: string) => void;
    };
    mode: AvailableModes;
};
function AttributesList(props: AttributesListProps) {
    const entityname = props.entityname;
    const recordid = props.recordsIds?.length === 1 ? props.recordsIds?.at(0) : undefined;
    const filter = props.filter;

    const [selectedAttribute, setSelectedAttribute] = useState<AttributeMetadata[]>([]);
    const [attributesMetadataRetrieved, fetchingMetadata] = RetrieveAttributesMetaData(entityname);
    const [attributesRetrieved, fetchingValues] = RetrieveAttributes(
        entityname,
        recordid,
        attributesMetadataRetrieved?.map((value) => {
            if (value.MStype !== MSType.Lookup) return value.LogicalName;
            else return "_" + value.LogicalName + "_value";
        }) ?? []
    );

    const selectableAttribute = useMemo(() => {
        const selectedAttributesName = selectedAttribute.map((attribute) => attribute.LogicalName);
        return attributesMetadataRetrieved.filter(
            (attribute) => !selectedAttributesName.includes(attribute.LogicalName)
        );
    }, [selectedAttribute, attributesMetadataRetrieved]);

    const handleSelectAttribute = useCallback((selectedAttribute: AttributeMetadata[]) => {
        setSelectedAttribute((array) => [...array, ...selectedAttribute]);
    }, []);

    const resetAttributes = useCallback(() => {
        setSelectedAttribute([]);
    }, []);

    const handleUnselectAttribute = useCallback((selectedAttribute: AttributeMetadata[]) => {
        const attributeNameToRemove = selectedAttribute.map((attribute) => attribute.LogicalName);
        setSelectedAttribute((array) =>
            array.filter((attribute) => !attributeNameToRemove.includes(attribute.LogicalName))
        );
    }, []);

    useEffect(() => {
        setSelectedAttribute([]);
    }, [props.resetEntity]);

    return !fetchingMetadata ? (
        <>
            <SelectAttribute
                attributesMetadata={selectableAttribute}
                selectAttribute={handleSelectAttribute}
                resetAttributes={resetAttributes}
                mode={props.mode}
            />
            <Stack spacing={"2px"} height="100%" sx={{
                overflowY: "scroll",
                overflowX: "hidden",
                [`& .${PROJECT_PREFIX}InputBase-root, & .${PROJECT_PREFIX}PickersInputBase-root`] : {
                    bgcolor: "white"
                }
            }}>
                {selectedAttribute?.map((metadata) => {
                    const attributeName =
                        metadata.MStype !== MSType.Lookup
                            ? metadata.LogicalName
                            : "_" + metadata.LogicalName + "_value";
                    return (
                        <AttributeNode
                            // A reset remounts the rows, which drops what was typed.
                            key={attributeName + props.resetAttributes}
                            disabled={
                                props.mode !== "create" ? !metadata.IsValidForUpdate : !metadata.IsValidForCreate
                            }
                            attribute={metadata}
                            entityname={props.entityname}
                            value={attributesRetrieved[attributeName]}
                            valueTarget={
                                attributesRetrieved[attributeName + "@Microsoft.Dynamics.CRM.lookuplogicalname"]
                            }
                            filter={filter}
                            hidden={fetchingValues}
                            sendUntouched={props.mode === "create" && !fetchingValues}
                            canSetEmpty={props.recordsIds?.length > 1}
                            attributeToUpdateManager={props.attributeToUpdateManager}
                            unselectAttribute={handleUnselectAttribute}
                        />
                    );
                })}
                {fetchingValues &&
                    [...Array(16)].map((_value, index) => (
                        <Skeleton
                            key={`waitingupdaterecordskeleton${index}`}
                            variant="rounded"
                            height={ROW_HEIGHT + "px"}
                        />
                    ))}
            </Stack>
        </>
    ) : (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
            <CircularProgress size={100} thickness={4.5} />
        </div>
    );
}

type AttributeNodeProps = {
    attribute: AttributeMetadata;
    entityname: string;
    value: any;
    valueTarget?: string;
    disabled: boolean;
    filter: string;
    /** Rows stay mounted while the values load, so what was typed is kept. */
    hidden: boolean;
    sendUntouched: boolean;
    canSetEmpty: boolean;
    attributeToUpdateManager: {
        setAttributesValue: (key: string, value: any) => void;
        removeAttributesValue: (key: string) => void;
    };
    unselectAttribute: (selectedAttribute: AttributeMetadata[]) => void;
};
const AttributeNode = React.memo((props: AttributeNodeProps) => {
    const theme = useTheme();

    const { value: isDirty, setTrue, setFalse } = useBoolean(false);
    const manageDirty = { setTrue, setFalse };

    const { value: toReset, setTrue: setToReset, setFalse: resetToReset } = useBoolean(false);
    const { value: toRemove, setTrue: setToRemove, setFalse: resetToRemove } = useBoolean(false);
    const [isVisible, setIsVisible] = useState<boolean>(true);

    // The input only reports its value here: the row decides whether the column is sent.
    const [reported, setReported] = useState<{ key: string; value: any } | null>(null);
    const inputManager = useMemo(
        () => ({
            setAttributesValue: (key: string, value: any) => setReported({ key, value }),
            removeAttributesValue: () => setReported(null)
        }),
        []
    );
    const { setAttributesValue, removeAttributesValue } = props.attributeToUpdateManager;
    const isSent = !props.disabled && (props.sendUntouched || isDirty);
    useEffect(() => {
        if (!isSent || !reported) return;
        // An untouched two-option reports undefined, which JSON leaves out: only a dirty one is sent as null.
        setAttributesValue(reported.key, isDirty ? reported.value ?? null : reported.value);
        return () => removeAttributesValue(reported.key);
    }, [isSent, isDirty, reported, setAttributesValue, removeAttributesValue]);

    // State and status cannot be empty, and a row without an input reports nothing.
    const isEmptiable =
        props.canSetEmpty &&
        !props.disabled &&
        reported !== null &&
        props.attribute.MStype !== MSType.State &&
        props.attribute.MStype !== MSType.Status;

    const tooltipText = useMemo(() => {
        return attributeMetadataTooltipGenerator(props.attribute);
    }, [props.attribute]);

    const className: string = useMemo(
        () => (props.disabled ? "disabled" : isDirty ? "dirty" : ""),
        [props.disabled, isDirty]
    );

    const isVisibleStyle: string = useMemo(() => (isVisible ? "" : "none"), [isVisible]);

    const backgroundColorStyle: string = useMemo(
        () => (props.disabled ? theme.palette.grey[200] : isDirty ? theme.palette.primary.main : ""),
        [props.disabled, isDirty]
    );

    useEffect(() => {
        (async () => {
            return (
                props.attribute.DisplayName.toLowerCase().indexOf(props.filter) !== -1 ||
                props.attribute.LogicalName.indexOf(props.filter) !== -1 ||
                props.attribute.SchemaName.toLowerCase().indexOf(props.filter) !== -1
            );
        })().then((result) => {
            setIsVisible(result);
        });
    }, [props.filter, props.attribute]);

    useEffect(() => {
        if (toReset === true) {
            resetToReset();
        }
    }, [toReset, resetToReset]);

    useEffect(() => {
        if (toRemove === true) {
            resetToRemove();
            props.unselectAttribute([props.attribute]);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.unselectAttribute, toRemove, resetToRemove]);

    return (
        <Stack
            borderRadius={theme.shape.borderRadius + "px"}
            direction="row"
            width="100%"
            alignItems="center"
            spacing="2px"
            className={className}
            style={{
                display: props.hidden ? "none" : isVisibleStyle,
                backgroundColor: backgroundColorStyle
            }}>
            <NoMaxWidthTooltip enterDelay={500} title={tooltipText} arrow placement="left" disableFocusListener>
                <Stack height="100%" justifyContent="center" width="80%" overflow="hidden">
                    <Typography
                        key={props.attribute.LogicalName + "_label"}
                        textOverflow="ellipsis"
                        whiteSpace="nowrap"
                        overflow="hidden"
                        className={className}
                        paddingLeft="5px"
                        sx={(theme) => ({
                            color: props.disabled ? theme.palette.text.disabled : isDirty ? theme.palette.secondary.contrastText : theme.palette.text.primary
                        })}
                    >
                        {props.attribute.DisplayName}
                    </Typography>
                </Stack>
            </NoMaxWidthTooltip>

            <AttributeFactory
                key={props.attribute.LogicalName}
                attribute={props.attribute}
                entityname={props.entityname}
                value={props.value}
                valueTarget={props.valueTarget}
                manageDirty={{ set: manageDirty.setTrue, remove: manageDirty.setFalse, isDirty }}
                reset={toReset}
                remove={toRemove}
                disabled={props.disabled}
                attributeToUpdateManager={inputManager}
            />
            {isEmptiable && !isDirty && (
                <IconButton title="Set to empty" onClick={setTrue} sx={{ padding: "6px" }} tabIndex={-1}>
                    <BackspaceIcon fontSize="large" />
                </IconButton>
            )}
            {isDirty ? (
                <IconButton title="Restore to initial value" onClick={setToReset} sx={{ padding: "6px" }} tabIndex={-1}>
                    <RestoreIcon fontSize="large" />
                </IconButton>
            ) : (
                <IconButton title="Remove to update list" onClick={setToRemove} sx={{ padding: "6px" }} tabIndex={-1}>
                    <DeleteIcon fontSize="large" />
                </IconButton>
            )}
        </Stack>
    );
});

function AttributeFactory(props: AttributeProps & { entityname: string; valueTarget?: string }) {
    const theme = useTheme();

    switch (props.attribute.MStype) {
        case MSType.Lookup:
            return (
                <LookupNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                    theme={theme}
                    entityname={props.entityname}
                    valueTarget={props.valueTarget}
                />
            );
        case MSType.String:
            return (
                <StringNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Memo:
            return (
                <MemoNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Decimal:
            return (
                <DecimalNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Double:
            return (
                <DoubleNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Money:
            return (
                <MoneyNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Integer:
            return (
                <IntegerNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.BigInt:
            return (
                <BigIntNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Boolean:
            return (
                <BooleanNode
                    attribute={props.attribute}
                    entityname={props.entityname}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.DateTime:
            return (
                <DateTimeNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Status:
            return (
                <GroupedPicklistNode
                    attribute={props.attribute}
                    entityname={props.entityname}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                    groupBy="State"
                />
            );
        case MSType.State:
            return (
                <PicklistNode
                    attribute={props.attribute}
                    entityname={props.entityname}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Picklist:
            return (
                <PicklistNode
                    nullable
                    attribute={props.attribute}
                    entityname={props.entityname}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.MultiSelectPicklist:
            return (
                <MultiplePicklistNode
                    attribute={props.attribute}
                    entityname={props.entityname}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        case MSType.Image:
            return (
                <ImageNode
                    attribute={props.attribute}
                    value={props.value}
                    manageDirty={props.manageDirty}
                    reset={props.reset}
                    remove={props.remove}
                    disabled={props.disabled}
                    attributeToUpdateManager={props.attributeToUpdateManager}
                />
            );
        default:
            return <></>;
    }
}

type NavBarProps = {
    setEntityname: (str: string) => void;
    setRecordsIds: Dispatch<SetStateAction<string[]>>;
    setCurrentRecord: () => void;
    launchUpdate: () => void;
    launchCreate: () => void;
    launchDelete: () => void;
    setFilterAttribute: (str: string) => void;
    entityname: string;
    recordsIds: string[];
    setMode: (mode: AvailableModes) => void;
    writeSettings: WriteSettings;
    setWriteSettings: Dispatch<SetStateAction<WriteSettings>>;
};

function NavTopBar(props: NavBarProps) {
    return (
        <Stack key="topbar" spacing={0.5} width="100%">
            <RecordSearchBar
                setEntityName={props.setEntityname}
                setRecordIds={props.setRecordsIds}
                reset={props.setCurrentRecord}
                entityName={props.entityname}
                recordIds={props.recordsIds}
                multiple
            />

            <RequestSettingsBar settings={props.writeSettings} setSettings={props.setWriteSettings} />

            <Stack direction={"row"} key="refreshandlaunch" spacing={3} width="100%" whiteSpace="nowrap">
                <Stack direction="row" spacing={0.5} alignItems="center" width="100%">
                    <Typography>Refresh:</Typography>

                    <ButtonGroup variant="outlined" fullWidth size="small" orientation="horizontal">
                        <Button
                            onClick={() => {
                                Xrm.Page.ui.refreshRibbon(true);
                            }}>
                            Ribbon
                        </Button>
                        <Button
                            onClick={() => {
                                Xrm.Page.data.refresh(false);
                            }}>
                            Form
                        </Button>
                    </ButtonGroup>
                </Stack>
                <SplitDropDownButtonGroup
                    options={[
                        {
                            title: (
                                <Stack direction="row" spacing={2}>
                                    <RocketLaunchIcon /> <div>Launch Create</div>
                                </Stack>
                            ),
                            action: props.launchCreate,
                            onSelect: () => props.setMode("create")
                        },
                        {
                            title: (
                                <Stack direction="row" spacing={2}>
                                    <RocketLaunchIcon /> <div>Launch Update</div>
                                </Stack>
                            ),
                            action: props.launchUpdate,
                            onSelect: () => props.setMode("update")
                        },
                        {
                            title: (
                                <Stack direction="row" spacing={2}>
                                    <DeleteIcon /> <div>Launch Delete</div>
                                </Stack>
                            ),
                            action: props.launchDelete,
                            disabled: props.recordsIds.length === 0
                        }
                    ]}
                    actionIndex={props.recordsIds.length === 0 ? 0 : 1}
                    variant="contained"
                />
            </Stack>
        </Stack>
    );
}

const filterOptions = createFilterOptions<AttributeMetadata>({
    ignoreAccents: true,
    ignoreCase: true,
    matchFrom: "any",
    stringify: (option) => option.DisplayName + "|" + option.LogicalName
});
interface SelectAttributeProps {
    attributesMetadata: AttributeMetadata[];
    selectAttribute: (selectedAttribute: AttributeMetadata[]) => void;
    resetAttributes: () => void;
    mode: AvailableModes;
}
function SelectAttribute(props: SelectAttributeProps) {
    const { attributesMetadata, selectAttribute, mode, resetAttributes } = props;

    const [groupby, setGroupby] = useState<StringKeys<AttributeMetadata> | null>(null);

    const attributesMetadataInner = useMemo(() => {
        const nameSort = attributesMetadata.sort((a, b) => a.DisplayName.localeCompare(b.DisplayName));
        if (groupby === "RequiredLevel") {
            const order: AttributeMetadata["RequiredLevel"][] = [
                "ApplicationRequired",
                "Recommended",
                "SystemRequired",
                "None"
            ];
            return order.flatMap((requiredLevel) => nameSort.filter((att) => att.RequiredLevel === requiredLevel));
        }
        if (groupby) {
            return nameSort.sort((a, b) => a[groupby].localeCompare(b[groupby]));
        }
        return nameSort;
    }, [attributesMetadata, groupby]);

    const selectGroup = useCallback(
        (groupByText: string) => {
            if (groupby) {
                const selectedAttributes = attributesMetadata.filter((a) => a[groupby] === groupByText);
                selectAttribute(selectedAttributes);
            }
        },
        [attributesMetadata, groupby, selectAttribute]
    );

    return (
        <Stack direction="row" spacing={0}>
            <Autocomplete
                fullWidth
                value={null}
                filterOptions={filterOptions}
                size="small"
                options={attributesMetadataInner}
                getOptionLabel={(option: AttributeMetadata) => option.DisplayName}
                key="attributeselector"
                autoSelect
                autoComplete
                blurOnSelect
                clearOnBlur
                // onChange={(event, option, reason) => { reason === 'selectOption' && option && selectAttribute([option]); }}
                renderInput={(params) => (
                    <TextField
                        {...params}
                        label="Search attribute to update"
                        slotProps={{
                            input: {
                                ...params.InputProps,
                                sx: {
                                    borderTopRightRadius: 0,
                                    borderBottomRightRadius: 0
                                }
                            }
                        }}
                    />
                )}
                renderOption={(renderProps: React.HTMLAttributes<HTMLLIElement>, option: AttributeMetadata) => {
                    const tooltipText = attributeMetadataTooltipGenerator(option);

                    const disabled =
                        (mode === "update" && !option.IsValidForUpdate) ||
                        (mode === "create" && !option.IsValidForCreate);

                    return (
                        <NoMaxWidthTooltip
                            enterDelay={500}
                            title={tooltipText}
                            arrow
                            placement="left"
                            disableFocusListener>
                            <ListItem
                                key={`selectAttribute-option-${option.LogicalName}`}
                                {...renderProps}
                                sx={{
                                    ...(disabled ? { color: "text.disabled" } : { cursor: "pointer" }),
                                    py: "0 !important"
                                }}
                                onClick={() => selectAttribute([option])}>
                                <ListItemText>{option.DisplayName}</ListItemText>
                            </ListItem>
                        </NoMaxWidthTooltip>
                    );
                }}
                groupBy={(option) => (groupby ? option[groupby] : "")}
                renderGroup={(params) => (
                    <>
                        {params.group && (
                            <ListItem
                                key={params.key}
                                sx={(theme) => ({ bgcolor: lighten(theme.palette.primary.main, 0.9) })}>
                                <ListItemText sx={{ color: "text.secondary" }}>
                                    {params.group
                                        .replace("Microsoft.Dynamics.CRM.", "")
                                        .replace("AttributeMetadata", "")}
                                </ListItemText>
                                <Button onClick={() => selectGroup(params.group)}>Select Group</Button>
                            </ListItem>
                        )}
                        <List
                            key={`selectAttribute-group-${params.key}-options`}
                            sx={{ ...(params.group && { ml: 1, pt: 0.5 }) }}>
                            {params.children}
                        </List>
                    </>
                )}
                sx={{
                    my: 0.5
                }}
            />
            <DropDownButton
                title={<SettingsIcon />}
                variant="outlined"
                options={[
                    {
                        id: "ungroup",
                        title: "Ungroup",
                        disabled: !groupby,
                        onClick: () => setGroupby(null)
                    },
                    {
                        id: "groupByRequirement",
                        title: "Group by Requirement Level",
                        disabled: groupby === "RequiredLevel",
                        onClick: () => setGroupby("RequiredLevel")
                    },
                    {
                        id: "groupByType",
                        title: "Group by Type",
                        disabled: groupby === "MStype",
                        onClick: () => setGroupby("MStype")
                    },
                    {
                        id: "selectAll",
                        title: "Select All Attributes",
                        onClick: () => selectAttribute(attributesMetadata)
                    }
                ]}
                sx={{
                    my: 0.5,
                    // borderRadius: 0,
                    borderTopLeftRadius: 0,
                    borderBottomLeftRadius: 0
                }}
            />
            <Tooltip
                title={<Typography variant="h6">Clear Selection</Typography>}
                arrow
                disableInteractive
                placement="top">
                <Button
                    onClick={resetAttributes}
                    size="small"
                    sx={{
                        my: 0.5,
                        ml: 0.5
                        // borderTopLeftRadius: 0,
                        // borderBottomLeftRadius: 0,
                    }}>
                    Clear
                </Button>
            </Tooltip>
        </Stack>
    );
}

// const updateRecord = new UpdateRecordButton();
export default UpdateRecordProcess;
