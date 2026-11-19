import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";

import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import {
    defaultEnvironmentTheme,
    getEnvironmentDefaultStyle,
    notifyEnvironmentThemeChanged,
    STORAGE_EnvironmentTheme,
    type EnvironmentStyle,
    type TYPE_EnvironmentTheme
} from "../../utils/global/environmentType";
import MessageManager from "../../utils/global/MessageManager";
import { useEnvironment } from "../../utils/hooks/use/useEnvironment";
import { MessageType } from "../../utils/types/Message";
import { BLOCKED_LOG_EVENT, getBlockedLog, type BlockedRequest } from "./guard";

class EnvironmentGuardProcess extends ProcessButton {
    static id = "environmentguard";
    constructor() {
        super("environmentguard");
        this.process = EnvironmentGuard;
    }
}

type GuardKey = "blockWrites" | "lockCommandBar" | "lockFields" | "preventSave" | "warnOnLoad" | "logBlocked";

const GUARDS: { key: GuardKey; label: string; description: string }[] = [
    {
        key: "blockWrites",
        label: "Block write requests",
        description:
            "Refuses POST, PATCH, PUT and DELETE to this environment's Web API. The only guard here that is not merely cosmetic. Reads sent as $batch still go through, so a write nested inside a batch is not caught."
    },
    {
        key: "lockCommandBar",
        label: "Lock the command bar",
        description:
            "Dims and disables command bar buttons, except Refresh and Check Access. Global navigation and search stay usable. Keyboard access can still reach the overflow menu."
    },
    {
        key: "lockFields",
        label: "Lock form fields",
        description:
            "Stops fields responding to clicks. Tabbing into a field and typing still works, which is why blocking writes matters more than this."
    },
    {
        key: "preventSave",
        label: "Refuse saves",
        description:
            "Cancels every save on the form, including the auto-save Dynamics fires when you navigate away."
    },
    {
        key: "warnOnLoad",
        label: "Warn on each page load",
        description: "Shows a notification naming this environment and which guards are active."
    },
    {
        key: "logBlocked",
        label: "Log blocked requests",
        description:
            "Lists write requests that failed while the guard was on. It watches the page rather than asking the browser, so a genuine network outage looks the same - entries read 'blocked or failed'."
    }
];

const EnvironmentGuard = forwardRef<ProcessRef, ProcessProps>(function EnvironmentGuardProcess(
    props: ProcessProps,
    ref
) {
    const environment = useEnvironment();

    const [environmentTheme, setEnvironmentTheme] = useState<TYPE_EnvironmentTheme>(defaultEnvironmentTheme);
    const [style, setStyle] = useState<EnvironmentStyle | null>(null);
    const [blocked, setBlocked] = useState<BlockedRequest[]>([]);

    useEffect(() => {
        MessageManager.sendMessage(MessageType.GETCONFIGURATION, { key: STORAGE_EnvironmentTheme }).then(function (
            response: TYPE_EnvironmentTheme | null
        ) {
            if (!response) return;
            setEnvironmentTheme({ ...defaultEnvironmentTheme, ...response });
        });
    }, []);

    const defaultStyle = useMemo(() => getEnvironmentDefaultStyle(environment), [environment]);

    useEffect(() => {
        if (!environment) return;
        setStyle({ ...defaultStyle, ...environmentTheme.overrides[environment.url] });
    }, [environment, defaultStyle, environmentTheme]);

    // The observer lives in the main panel's root, so read its buffer and follow its events.
    useEffect(() => {
        const sync = () => setBlocked([...getBlockedLog()]);
        sync();
        window.addEventListener(BLOCKED_LOG_EVENT, sync);
        return () => window.removeEventListener(BLOCKED_LOG_EVENT, sync);
    }, []);

    useEffect(() => {
        props.setBadge(blocked.length || null);
    }, [blocked, props]);

    const save = useCallback(
        (next: EnvironmentStyle | null) => {
            if (!environment) return;

            const overrides = { ...environmentTheme.overrides };
            if (next) {
                overrides[environment.url] = next;
            } else {
                delete overrides[environment.url];
            }

            const updated = { ...environmentTheme, overrides: overrides };
            setEnvironmentTheme(updated);
            MessageManager.sendMessage(MessageType.SETCONFIGURATION, {
                key: STORAGE_EnvironmentTheme,
                configurations: updated
            });
            notifyEnvironmentThemeChanged();
        },
        [environment, environmentTheme]
    );

    const toggle = useCallback(
        (key: GuardKey, value: boolean) => {
            if (!style) return;
            const next = { ...style, [key]: value };
            setStyle(next);
            save(next); // Applies live: no page refresh, so this is also the way out of a guarded org.
        },
        [style, save]
    );

    return (
        <Stack direction="column" spacing={1} width="-webkit-fill-available" height="calc(100% - 20px)" padding="10px">
            <Alert severity="warning" sx={{ py: 0 }}>
                <Typography variant="body2">
                    An accident guard, not a security control. It stops this browser while the extension is on.
                </Typography>
            </Alert>

            {!environment && <Typography variant="body2">Identifying the current environment...</Typography>}

            {environment && style && (
                <Stack direction="column" spacing={1} overflow="auto">
                    <Typography variant="body2" fontWeight="bold">
                        {environment.friendlyName}
                    </Typography>
                    <Typography variant="caption" sx={{ wordBreak: "break-all" }}>
                        {environment.url}
                    </Typography>
                    <Typography variant="caption">Detected as {environment.type}</Typography>

                    <Divider />

                    {GUARDS.map((guard) => (
                        <Stack key={guard.key} direction="column">
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={style[guard.key]}
                                        onChange={(event) => toggle(guard.key, event.target.checked)}
                                    />
                                }
                                label={<Typography variant="body2">{guard.label}</Typography>}
                            />
                            <Typography variant="caption" color="text.secondary" pl={2} pb={1}>
                                {guard.description}
                            </Typography>
                        </Stack>
                    ))}

                    <Button size="small" onClick={() => save(null)}>
                        Reset to defaults for this environment
                    </Button>

                    <Divider />

                    <Typography variant="caption">Blocked or failed writes ({blocked.length})</Typography>
                    {blocked.length === 0 && (
                        <Typography variant="caption" color="text.secondary">
                            Nothing yet.
                        </Typography>
                    )}
                    {blocked.map((entry) => (
                        <Typography
                            key={`${entry.timestamp}_${entry.url}`}
                            variant="caption"
                            sx={{ wordBreak: "break-all" }}>
                            <b>{entry.method}</b> {new Date(entry.timestamp).toLocaleTimeString()} - {entry.url}
                        </Typography>
                    ))}
                </Stack>
            )}
        </Stack>
    );
});

export default EnvironmentGuardProcess;
