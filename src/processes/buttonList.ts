import { ToolPanelButton } from "~utils/global/.toolPanelButton";

import { type StorageConfiguration } from "../utils/types/StorageConfiguration";
import allFields from "./allFields/button";
import auditHistory from "./auditHistory/button";
import commandDebugger from "./commandDebugger/button";
import customApiRunner from "./customApiRunner/button";
import dirtyFields from "./dirtyFields/button";
import entitiesList from "./entitiesList/button";
import fetchXmlBuilder from "./fetchXmlBuilder/button";
import environmentGuard from "./environmentGuard/button";
import formFlags from "./formFlags/button";
import formToolsV2 from "./formToolsv2/button";
import impersonation from "./impersonation/button";
import metadataBrowser from "./metadataBrowser/button";
import navigation from "./navigation/button";
import optionSetTable from "./optionSetTable/button";
import pluginTraceLogsExplorer from "./pluginTraceLogsExplorer/button";
import relatedRecords from "./relatedRecords/button";
import securityExplorer from "./securityExplorer/button";
import createConfiguration from "./setConfiguration/button";
import updateRecord from "./updateRecord/button";
import userSecurity from "./userSecurity/button";
import webResourceEditor from "./webResourceEditor/button";
import workflowExplorer from "./workflowExplorer/button";


export const ToolPanelButtonList: ToolPanelButton[] = [
    new formToolsV2(),
    new updateRecord(),
    new allFields(),
    new optionSetTable(),
    new dirtyFields(),
    new relatedRecords(),
    new auditHistory(),
    new entitiesList(),
    new impersonation(),
    new userSecurity(),
    new securityExplorer(),
    // // ...(TARGET === ExtensionTarget.Chrome ? [webResourceEditor] : []),
    new webResourceEditor(),
    new pluginTraceLogsExplorer(),
    new metadataBrowser(),
    new navigation(),
    new commandDebugger(),
    new formFlags(),
    new workflowExplorer(),
    new customApiRunner(),
    new fetchXmlBuilder(),
    new environmentGuard(),
    new createConfiguration()
];

export function getToolButton(prefixedId: string): ToolPanelButton | null {
    return ToolPanelButtonList.find((tool) => tool.prefixedId === prefixedId);
}

// export const ProcessesInstance: ProcessButton[] = [
//     new formToolsV2(),
//     new updateRecord(),
//     new allFields(),
//     new optionSetTable(),
//     new dirtyFields(),
//     new relatedRecords(),
//     new entitiesList(),
//     new impersonation(),
//     // ...(TARGET === ExtensionTarget.Chrome ? [webResourceEditor] : []),
//     new webResourceEditor(),
//     new pluginTraceLogsExplorer(),
//     new metadataBrowser(),
//     new navigation(),
//     new commandDebugger(),
//     new createConfiguration()
// ];

// On the rail without configuring anything. Removable in the Configuration Manager as usual.
// Keep every one of these expand:false - a function button such as ribbondebugenabler runs its
// execute() when the panel opens on it, which for that one means reloading the page.
const DEFAULT_OPEN_TOOLS = new Set(
    [
        "formtoolsv2",
        "updaterecord",
        "allfields",
        "optionsettable",
        "dirtyfields",
        "relatedRecords",
        "audithistory",
        "entitiesList",
        "usersecurity",
        "workflowexplorer",
        "navigation",
        "ribbondebugenabler"
    ].map((id) => ToolPanelButton.prefixId + id)
);

export const defaultToolList: StorageConfiguration[] = ToolPanelButtonList.map((tool) => {
    return {
        id: tool.prefixedId,
        startOnLoad: DEFAULT_OPEN_TOOLS.has(tool.prefixedId),
        hidden: false,
        expand: false,
        options: null
    };
});

//* Workflow Activities Explorer
//* pluginTrace: add filtering on step name (maybe add an accordeon navigation bar containing all filtering options)
//! pluginTrace: Context section croped when screen too small
//! update: lookups with multiple targets use only one for the grid explorer
//! update: lookups with multiple targers cannot create/update because it miss the target in the logicalname
//! related records: errors during retreiving (Account - OneToMany)
//! metadata: actions menu don't close on clickaway
//! dirty: oldValue issue on complex email fields
//? formtool: label not displayed in sub form (lookup control)//! metadata: ObjectListGrid.tsx renderCell always returns, so DisplayName/Description/Options cells lose the grid's hover title
//! userSecurity / impersonation / securityExplorer / customApiRunner ParameterInput / pluginTrace list: noWrap names and emails without a title
//! DropDownButton and SplitDropDownButtonGroup: Popper with disablePortal gets clipped by scrolling panels (updateRecord, customApiRunner, webResourceEditor)
//? main: show/hide toggle (zIndex 100000) floats over the bottom-right of the webResourceEditor fullscreen dialog
//? pluginTrace: TraceLogDialog width hardcodes a 450px panel and sits on the Modal root, not the paper
