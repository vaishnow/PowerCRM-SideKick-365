import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Slider from "@mui/material/Slider";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { forwardRef, useCallback, useEffect, useMemo, useState } from "react";

import { ProcessButton, type ProcessProps, type ProcessRef } from "../../utils/global/.processClass";
import {
    BarStyle,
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
    const [appearanceSaved, setAppearanceSaved] = useState<boolean>(false);

    useEffect(() => {
        MessageManager.sendMessage(MessageType.GETCONFIGURATION, { key: STORAGE_EnvironmentTheme }).then(function (
            response: TYPE_EnvironmentTheme | null
        ) {
            if (!response) return;
            setEnvironmentTheme({ ...defaultEnvironmentTheme, ...response });
        });
    }, []);

    const defaultStyle = useMemo(() => getEnvironmentDefaultStyle(environment), [environment]);

    // The editor only opens once the environment is known, otherwise it would edit the wrong url.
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

    const persist = useCallback(async (change: (stored: TYPE_EnvironmentTheme) => TYPE_EnvironmentTheme) => {
        // Another organisation's tab may have saved since this tool opened.
        const response: TYPE_EnvironmentTheme | null = await MessageManager.sendMessage(
            MessageType.GETCONFIGURATION,
            { key: STORAGE_EnvironmentTheme }
        );
        const updated = change({ ...defaultEnvironmentTheme, ...response });
        setEnvironmentTheme(updated);
        MessageManager.sendMessage(MessageType.SETCONFIGURATION, {
            key: STORAGE_EnvironmentTheme,
            configurations: updated
        });
        notifyEnvironmentThemeChanged();
    }, []);

    const save = useCallback(
        (next: EnvironmentStyle | null) => {
            if (!environment) return;

            persist((stored) => {
                const overrides = { ...stored.overrides };
                if (next) {
                    overrides[environment.url] = next;
                } else {
                    delete overrides[environment.url];
                }
                return { ...stored, overrides: overrides };
            });
        },
        [environment, persist]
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

    const saveAppearance = useCallback(() => {
        save(style);
        setAppearanceSaved(true);
        setTimeout(() => setAppearanceSaved(false), 2000);
    }, [save, style]);

    return (
        <Stack direction="column" spacing={1} width="-webkit-fill-available" height="calc(100% - 20px)" padding="10px">
            <Alert severity="warning" sx={{ py: 0 }}>
                <Typography variant="body2">
                    An accident guard, not a security control. It only covers Dynamics pages open in this browser, while
                    the extension is on. Requests that start on another website are not blocked.
                </Typography>
            </Alert>

            <FormControlLabel
                sx={{ pl: 2 }}
                control={
                    <Switch
                        checked={environmentTheme.enabled}
                        onChange={(event) => {
                            const enabled = event.target.checked;
                            persist((stored) => ({ ...stored, enabled: enabled }));
                        }}
                    />
                }
                label={<Typography variant="body2">Enabled for every environment</Typography>}
            />
            <Typography variant="caption" color="text.secondary" pl={2}>
                Off turns colouring and every guard off everywhere, whatever each environment is set to.
            </Typography>

            <Divider />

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
                    <Typography variant="caption" color="text.secondary">
                        Everything below applies to this environment only.
                    </Typography>

                    <Divider />

                    <Typography variant="subtitle2">Appearance</Typography>
                    <Typography variant="caption" color="text.secondary">
                        So a Production environment is not mistaken for a Sandbox. An environment that cannot be
                        identified uses the Production colour. Press Save to apply.
                    </Typography>

                    <Stack direction="row" spacing={1} alignItems="center" pt={1}>
                        <TextField
                            size="small"
                            fullWidth
                            label="Text"
                            value={style.label}
                            onChange={(event) => setStyle({ ...style, label: event.target.value })}
                        />
                        <input
                            type="color"
                            value={style.color}
                            onChange={(event) => setStyle({ ...style, color: event.target.value })}
                        />
                    </Stack>

                    <TextField
                        select
                        size="small"
                        fullWidth
                        label="Tools bar"
                        value={style.barStyle}
                        onChange={(event) => setStyle({ ...style, barStyle: event.target.value as BarStyle })}>
                        <MenuItem value={BarStyle.None}>None</MenuItem>
                        <MenuItem value={BarStyle.Tint}>Tint</MenuItem>
                        <MenuItem value={BarStyle.Solid}>Solid colour</MenuItem>
                    </TextField>

                    <FormControlLabel
                        control={
                            <Checkbox
                                size="small"
                                checked={style.showLabel}
                                onChange={(event) => setStyle({ ...style, showLabel: event.target.checked })}
                            />
                        }
                        label={<Typography variant="body2">Show the text in the tools bar</Typography>}
                    />

                    <Stack direction="column" pr={1}>
                        <Typography variant="body2">Border around the Dynamics page: {style.borderWidth}px</Typography>
                        <Slider
                            size="small"
                            min={0}
                            max={10}
                            step={1}
                            marks
                            valueLabelDisplay="auto"
                            value={style.borderWidth}
                            onChange={(event, value) => setStyle({ ...style, borderWidth: value as number })}
                        />
                    </Stack>

                    <Button variant="contained" onClick={saveAppearance}>
                        {appearanceSaved ? "Saved" : "Save appearance"}
                    </Button>

                    <Divider />

                    <Typography variant="subtitle2">Guards</Typography>
                    <Typography variant="caption" color="text.secondary" pb={1}>
                        Each one applies the moment you switch it, which is also the way out of a guarded environment.
                        Switching one also saves any appearance edit above.
                    </Typography>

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
                        Reset this environment to its detected defaults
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
