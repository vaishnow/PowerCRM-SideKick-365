import CloseIcon from "@mui/icons-material/Close";
import { DiffEditor } from "@monaco-editor/react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import JsonView from "@uiw/react-json-view";
import { forwardRef, useEffect, useMemo, useState } from "react";

import EntitySelector from "../../utils/components/EntitySelector";
import {
    CustomLoadingOverlay,
    CustomNoRowsOverlay,
    Transition
} from "../../utils/components/MetadataBrowser/StyledDataGrid";
import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { useCurrentRecord } from "../../utils/hooks/use/useCurrentRecord";
import { useFormContextDocument } from "../../utils/hooks/use/useFormContextDocument";
import { type ComponentLayer, RetrieveComponentLayers } from "../../utils/hooks/XrmApi/RetrieveComponentLayers";
import { RetrieveAttributesMetaData } from "../../utils/hooks/XrmApi/RetrieveAttributesMetaData";
import { RetrieveEntities } from "../../utils/hooks/XrmApi/RetrieveEntities";

class SolutionLayersProcess extends ProcessButton {
    static id = "solutionlayers";
    constructor() {
        super("solutionlayers");
        this.process = SolutionLayers;
    }
}

/** msdyn_solutioncomponentname takes the solution component type name. */
type ComponentType = "Entity" | "Attribute" | "SystemForm" | "WebResource";

const COMPONENT_TYPES: { value: ComponentType; label: string }[] = [
    { value: "Entity", label: "Entity" },
    { value: "Attribute", label: "Attribute" },
    { value: "SystemForm", label: "Form" },
    { value: "WebResource", label: "Web resource" }
];

/** Common solution component type names: any other one can be typed in the picker. */
const ANY_COMPONENT_TYPES = [
    "Entity",
    "Attribute",
    "Relationship",
    "OptionSet",
    "EntityKey",
    "SystemForm",
    "SavedQuery",
    "SavedQueryVisualization",
    "WebResource",
    "SiteMap",
    "AppModule",
    "RibbonCustomization",
    "Workflow",
    "Role",
    "FieldSecurityProfile",
    "PluginAssembly",
    "PluginType",
    "SDKMessageProcessingStep",
    "SDKMessageProcessingStepImage",
    "ServiceEndpoint",
    "ConnectionRole",
    "EmailTemplate",
    "Report",
    "DuplicateRule",
    "SLA",
    "ConvertRule",
    "HierarchyRule",
    "SimilarityRule",
    "MobileOfflineProfile",
    "CustomControl",
    "CanvasApp",
    "ConnectionReference",
    "EnvironmentVariableDefinition"
];

const GUID_REGEX = /^\{?[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\}?$/;

type GridRow = ComponentLayer & { isActive: boolean };

const COLUMNS: GridColDef<GridRow>[] = [
    { field: "msdyn_order", headerName: "Order", width: 70, type: "number" },
    { field: "msdyn_solutionname", headerName: "Solution", flex: 1, minWidth: 140 },
    { field: "msdyn_publishername", headerName: "Publisher", flex: 1, minWidth: 120 },
    {
        field: "msdyn_overwritetime",
        headerName: "Overwrite time",
        width: 160,
        valueFormatter: (value: string | null) => (value ? new Date(value).toLocaleString() : "")
    },
    {
        field: "isActive",
        headerName: "Active",
        width: 80,
        renderCell: (params) => (params.value ? <Chip size="small" color="success" label="Active" /> : null)
    }
];

const SolutionLayers = forwardRef<ProcessRef, ProcessProps>(function SolutionLayers(props: ProcessProps, ref) {
    const { entityName: currentEntityName } = useCurrentRecord();
    const { formContext, d365MainAndIframeUpdated } = useFormContextDocument();

    const [componentType, setComponentType] = useState<ComponentType>("Entity");
    const [entityName, setEntityName] = useState<string>(currentEntityName ?? "");
    const [attributeId, setAttributeId] = useState<string | null>(null);
    const [webResourceName, setWebResourceName] = useState<string>("");
    const [webResourceId, setWebResourceId] = useState<string | null>(null);
    const [selectedLayer, setSelectedLayer] = useState<ComponentLayer | null>(null);
    const [showAll, setShowAll] = useState<boolean>(false);
    const [anyType, setAnyType] = useState<string>("");
    const [anyId, setAnyId] = useState<string>("");

    // The table open in the page is the starting point, and follows navigation.
    useEffect(() => {
        if (currentEntityName) setEntityName(currentEntityName);
    }, [currentEntityName]);
    useEffect(() => {
        setAttributeId(null);
    }, [entityName]);

    const [entities] = RetrieveEntities();
    const [attributes, isFetchingAttributes] = RetrieveAttributesMetaData(
        componentType === "Attribute" ? entityName : ""
    );

    useEffect(() => {
        setWebResourceId(null);
        if (!webResourceName) return;
        let stale = false;
        Xrm.WebApi.online
            .retrieveMultipleRecords(
                "webresource",
                `?$select=webresourceid&$filter=name eq '${webResourceName.replace(/'/g, "''")}'`
            )
            .then(
                (result) => !stale && setWebResourceId(result.entities[0]?.webresourceid ?? null),
                () => !stale && setWebResourceId(null)
            );
        return () => {
            stale = true;
        };
    }, [webResourceName]);

    const componentId = useMemo(() => {
        switch (componentType) {
            case "Entity":
                return entities.find((entity) => entity.logicalname === entityName)?.entityid ?? null;
            case "Attribute":
                return attributeId;
            case "SystemForm":
                return formContext?.ui?.formSelector?.getCurrentItem()?.getId() ?? null;
            case "WebResource":
                return webResourceId;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [componentType, entities, entityName, attributeId, formContext, d365MainAndIframeUpdated, webResourceId]);

    const isAnyIdValid = GUID_REGEX.test(anyId.trim());
    const [layers, isFetching, error] = RetrieveComponentLayers(
        showAll ? anyType : componentType,
        showAll ? (isAnyIdValid ? anyId.trim() : null) : componentId
    );
    const rows = useMemo<GridRow[]>(
        () => layers.map((layer, index) => ({ ...layer, isActive: index === 0 })),
        [layers]
    );

    return (
        <Stack spacing={1} padding="10px" height="calc(100% - 20px)">
            <FormControlLabel
                control={<Checkbox checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />}
                label="Show all components"
            />

            {showAll ? (
                <>
                    <Autocomplete
                        size="small"
                        freeSolo
                        options={ANY_COMPONENT_TYPES}
                        inputValue={anyType}
                        onInputChange={(event, value) => setAnyType(value.trim())}
                        renderInput={(params) => <TextField {...params} label="Component type" />}
                    />
                    <TextField
                        size="small"
                        label="Component id"
                        placeholder="00000000-0000-0000-0000-000000000000"
                        value={anyId}
                        onChange={(event) => setAnyId(event.target.value)}
                        error={!!anyId && !isAnyIdValid}
                        helperText={anyId && !isAnyIdValid ? "Not a GUID." : " "}
                    />
                </>
            ) : (
                <ToggleButtonGroup
                    size="small"
                    exclusive
                    fullWidth
                    value={componentType}
                    onChange={(event, value) => value && setComponentType(value)}>
                    {COMPONENT_TYPES.map((type) => (
                        <ToggleButton key={type.value} value={type.value}>
                            {type.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            )}

            {!showAll && (componentType === "Entity" || componentType === "Attribute") && (
                <EntitySelector entityname={entityName} setEntityname={setEntityName} fullWidth />
            )}
            {!showAll && componentType === "Attribute" && (
                <Autocomplete
                    size="small"
                    options={attributes}
                    loading={isFetchingAttributes}
                    getOptionLabel={(option) => `${option.DisplayName} (${option.LogicalName})`}
                    value={attributes.find((attribute) => attribute.MetadataId === attributeId) ?? null}
                    onChange={(event, option) => setAttributeId(option?.MetadataId ?? null)}
                    renderInput={(params) => <TextField {...params} label="Attribute" />}
                />
            )}
            {!showAll && componentType === "SystemForm" && (
                <Typography variant="body2">
                    {componentId
                        ? `Current form: ${formContext?.ui?.formSelector?.getCurrentItem()?.getLabel()}`
                        : "Open a record form to see its layers."}
                </Typography>
            )}
            {!showAll && componentType === "WebResource" && (
                <TextField
                    size="small"
                    label="Web resource name"
                    placeholder="new_/scripts/account.js, then Enter"
                    defaultValue={webResourceName}
                    onBlur={(event) => setWebResourceName(event.target.value.trim())}
                    onKeyDown={(event) =>
                        event.key === "Enter" && setWebResourceName((event.target as HTMLInputElement).value.trim())
                    }
                    helperText={webResourceName && !webResourceId ? "No web resource with this name." : " "}
                />
            )}

            {error && (
                <Typography variant="caption" color="error">
                    {error}
                </Typography>
            )}

            <Box flexGrow={1} minHeight={0}>
                <DataGrid
                    rows={rows}
                    columns={COLUMNS}
                    getRowId={(row) => row.msdyn_componentlayerid}
                    loading={isFetching}
                    initialState={{ pagination: { paginationModel: { pageSize: -1 } } }}
                    rowHeight={32}
                    columnHeaderHeight={36}
                    hideFooter
                    onRowClick={(params) => setSelectedLayer(params.row)}
                    slots={{ noRowsOverlay: CustomNoRowsOverlay, loadingOverlay: CustomLoadingOverlay }}
                />
            </Box>

            {selectedLayer && (
                <LayerDialog layers={layers} initialLayer={selectedLayer} onClose={() => setSelectedLayer(null)} />
            )}
        </Stack>
    );
});

type ComponentProperty = { Key: string; Value: any };

function parseJson(json: string | undefined): any {
    try {
        return json ? JSON.parse(json) : null;
    } catch {
        return null;
    }
}

function getProperties(layer: ComponentLayer | undefined): ComponentProperty[] {
    return parseJson(layer?.msdyn_componentjson)?.Attributes ?? [];
}

/** Web resource content is stored base64 encoded: decoded so the diff is readable. */
function propertyText(layer: ComponentLayer | undefined, key: string): string {
    const value = getProperties(layer).find((property) => property.Key === key)?.Value;
    if (value === undefined || value === null) return "";
    if (typeof value !== "string") return JSON.stringify(value, null, 2);
    if (layer?.msdyn_solutioncomponentname === "WebResource" && key === "content") {
        try {
            const bytes = Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
            return new TextDecoder().decode(bytes).replace(/^﻿/, "");
        } catch {
            return value;
        }
    }
    return value;
}

function layerLabel(layer: ComponentLayer) {
    return `${layer.msdyn_order} - ${layer.msdyn_solutionname}`;
}

function LayerDialog(props: { layers: ComponentLayer[]; initialLayer: ComponentLayer; onClose: () => void }) {
    const { layers, initialLayer, onClose } = props;

    // By id: the grid hands out copies of its rows.
    const initialIndex = layers.findIndex(
        (layer) => layer.msdyn_componentlayerid === initialLayer.msdyn_componentlayerid
    );
    const [view, setView] = useState<"compare" | "raw">("compare");
    // Layers are top first: the one below is the next in the list.
    const [leftId, setLeftId] = useState<string>(
        (layers[initialIndex + 1] ?? initialLayer).msdyn_componentlayerid
    );
    const [rightId, setRightId] = useState<string>(initialLayer.msdyn_componentlayerid);
    const [onlyDifferences, setOnlyDifferences] = useState<boolean>(true);
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const left = layers.find((layer) => layer.msdyn_componentlayerid === leftId);
    const right = layers.find((layer) => layer.msdyn_componentlayerid === rightId);

    const properties = useMemo(() => {
        const leftProperties = getProperties(left);
        const rightProperties = getProperties(right);
        const keys = Array.from(new Set([...leftProperties, ...rightProperties].map((property) => property.Key))).sort();
        return keys
            .map((key) => {
                const leftValue = leftProperties.find((property) => property.Key === key)?.Value;
                const rightValue = rightProperties.find((property) => property.Key === key)?.Value;
                return { key, changed: JSON.stringify(leftValue) !== JSON.stringify(rightValue) };
            })
            .filter((property) => !onlyDifferences || property.changed);
    }, [left, right, onlyDifferences]);

    const layerSelect = (label: string, value: string, setValue: (id: string) => void) => (
        <TextField
            select
            size="small"
            label={label}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            sx={{ minWidth: 260 }}>
            {layers.map((layer) => (
                <MenuItem key={layer.msdyn_componentlayerid} value={layer.msdyn_componentlayerid}>
                    {layerLabel(layer)}
                </MenuItem>
            ))}
        </TextField>
    );

    return (
        <Dialog fullScreen open onClose={onClose} TransitionComponent={Transition}>
            <Stack spacing={1} padding="10px" height="calc(100% - 20px)">
                <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="h6" flexGrow={1}>
                        {layerLabel(initialLayer)}
                    </Typography>
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={view}
                        onChange={(event, value) => value && setView(value)}>
                        <ToggleButton value="compare">Compare</ToggleButton>
                        <ToggleButton value="raw">Raw</ToggleButton>
                    </ToggleButtonGroup>
                    <IconButton onClick={onClose} title="Close">
                        <CloseIcon />
                    </IconButton>
                </Stack>

                {view === "compare" ? (
                    <>
                        <Stack direction="row" spacing={1} alignItems="center">
                            {layerSelect("Left (original)", leftId, setLeftId)}
                            {layerSelect("Right (modified)", rightId, setRightId)}
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={onlyDifferences}
                                        onChange={(event) => setOnlyDifferences(event.target.checked)}
                                    />
                                }
                                label="Only differences"
                            />
                        </Stack>
                        <Stack direction="row" spacing={1} flexGrow={1} minHeight={0}>
                            <List dense sx={{ width: 240, overflowY: "auto", flexShrink: 0 }}>
                                {properties.map((property) => (
                                    <ListItemButton
                                        key={property.key}
                                        selected={property.key === selectedKey}
                                        onClick={() => setSelectedKey(property.key)}>
                                        <ListItemText
                                            primary={property.key}
                                            primaryTypographyProps={{
                                                fontWeight: property.changed ? "bold" : undefined
                                            }}
                                        />
                                    </ListItemButton>
                                ))}
                                {!properties.length && (
                                    <Typography variant="body2" p={1}>
                                        No differences.
                                    </Typography>
                                )}
                            </List>
                            <Box flexGrow={1} minWidth={0}>
                                {selectedKey ? (
                                    <DiffEditor
                                        original={propertyText(left, selectedKey)}
                                        modified={propertyText(right, selectedKey)}
                                        options={{ readOnly: true, originalEditable: false }}
                                    />
                                ) : (
                                    <Typography variant="body2" p={1}>
                                        Select a property.
                                    </Typography>
                                )}
                            </Box>
                        </Stack>
                    </>
                ) : (
                    <Stack spacing={1} overflow="auto" flexGrow={1}>
                        <Typography variant="subtitle2">Changes</Typography>
                        <JsonView
                            value={parseJson(initialLayer.msdyn_changes) ?? {}}
                            collapsed={2}
                            style={{ fontSize: "0.8em" }}
                        />
                        <Typography variant="subtitle2">Component JSON</Typography>
                        <JsonView
                            value={parseJson(initialLayer.msdyn_componentjson) ?? {}}
                            collapsed={2}
                            style={{ fontSize: "0.8em" }}
                        />
                    </Stack>
                )}
            </Stack>
        </Dialog>
    );
}

export default SolutionLayersProcess;
