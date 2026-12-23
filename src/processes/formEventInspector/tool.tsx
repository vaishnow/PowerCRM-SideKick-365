import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { forwardRef, useEffect, useMemo, useState, type ReactNode } from "react";

import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import { useFormContextDocument } from "../../utils/hooks/use/useFormContextDocument";
import { RetrieveSystemForm } from "../../utils/hooks/XrmApi/RetrieveSystemForm";
import { getLoadedFormVersion, getLoadedLibraries, parseFormXml } from "./utils";

class FormEventInspectorProcess extends ProcessButton {
    static id = "formeventinspector";
    constructor() {
        super("formeventinspector");
        this.process = FormEventInspector;
    }
}

const FormEventInspector = forwardRef<ProcessRef, ProcessProps>(function FormEventInspector(props: ProcessProps, ref) {
    const { formContext, d365MainAndIframeUpdated } = useFormContextDocument();

    const formId = useMemo(
        () => formContext?.ui?.formSelector?.getCurrentItem?.()?.getId?.(),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [formContext, d365MainAndIframeUpdated]
    );
    const [systemForm, isFetching, refresh] = RetrieveSystemForm(formId);

    const [loadedLibraries, setLoadedLibraries] = useState<string[]>([]);

    useEffect(() => {
        if (!formId) return;
        getLoadedLibraries().then(setLoadedLibraries, () => setLoadedLibraries([]));
    }, [formId]);

    const parsedForm = useMemo(() => (systemForm ? parseFormXml(systemForm.formxml) : null), [systemForm]);

    const runtimeOnlyLibraries = useMemo(
        () => loadedLibraries.filter((library) => !parsedForm?.libraries.includes(library)),
        [loadedLibraries, parsedForm]
    );

    // The list below is the server's definition. Warn when the form running in this tab is a different version.
    const isStale = useMemo(() => {
        if (!formId || systemForm?.versionNumber == null) return false;
        const loadedVersion = getLoadedFormVersion(formId);
        return loadedVersion !== null && loadedVersion !== systemForm.versionNumber;
    }, [formId, systemForm]);

    if (!formContext) {
        return <Typography p={1}>Open a record form to inspect its events.</Typography>;
    }

    return (
        <Stack height="calc(100% - 20px)" width="calc(100% - 20px)" padding="10px" spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                <Typography variant="subtitle2" noWrap title={systemForm?.name}>
                    {systemForm?.name ?? (isFetching ? "Loading form XML..." : "No form found")}
                </Typography>
                <Button variant="outlined" size="small" onClick={refresh} disabled={isFetching}>
                    Refresh
                </Button>
            </Stack>

            {isStale && (
                <Alert severity="warning" sx={{ py: 0 }}>
                    This form was published after the page loaded. The list below is the saved definition, not what is
                    running - reload to get them back in sync.
                </Alert>
            )}

            <List sx={{ overflowY: "auto", flex: "1 1 auto", pt: 0 }}>
                <EventGroup label={`Libraries (${(parsedForm?.libraries.length ?? 0) + runtimeOnlyLibraries.length})`}>
                    {parsedForm?.libraries.map((library, index) => (
                        <HandlerRow key={library} index={index} primary={library} />
                    ))}
                    {runtimeOnlyLibraries.map((library) => (
                        <HandlerRow key={library} primary={library} secondary="loaded at runtime - not on the form" />
                    ))}
                </EventGroup>

                {parsedForm?.events.map((event) => (
                    <EventGroup key={event.key} label={`${event.label} (${event.handlers.length})`}>
                        {event.handlers.map((handler, index) => (
                            <HandlerRow
                                key={`${event.key}_${index}`}
                                index={index}
                                primary={handler.functionName}
                                secondary={[
                                    handler.libraryName,
                                    handler.enabled ? null : "disabled",
                                    handler.passExecutionContext ? "execution context" : null
                                ]
                                    .filter(Boolean)
                                    .join(" - ")}
                            />
                        ))}
                    </EventGroup>
                ))}
            </List>

            <Typography variant="caption" color="text.secondary">
                Registered on the form definition. Handlers added at runtime by script are not listed.
            </Typography>
        </Stack>
    );
});

function EventGroup(props: { label: string; children: ReactNode }) {
    const { label, children } = props;

    const [open, setOpen] = useState<boolean>(true);

    return (
        <ListItem sx={{ p: 0, flexDirection: "column", alignItems: "stretch" }}>
            <Divider />
            <ListItemButton sx={{ pl: 1, pt: 0, pb: 0 }} onClick={() => setOpen((prev) => !prev)}>
                <ListItemText primary={label} />
                {open ? <ExpandLess /> : <ExpandMore />}
            </ListItemButton>
            <Collapse in={open} mountOnEnter unmountOnExit>
                <List component="div" sx={{ pt: 0 }}>
                    {children}
                </List>
            </Collapse>
        </ListItem>
    );
}

function HandlerRow(props: { index?: number; primary: string; secondary?: string }) {
    const { index, primary, secondary } = props;

    return (
        <ListItem sx={{ pl: 3, pt: 0, pb: 0 }}>
            <ListItemText
                title={primary}
                primary={index === undefined ? primary : `${index}. ${primary}`}
                secondary={secondary}
            />
        </ListItem>
    );
}

export default FormEventInspectorProcess;
