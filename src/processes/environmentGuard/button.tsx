import ShieldIcon from "@mui/icons-material/Shield";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";
import {
    defaultEnvironmentTheme,
    resolveEnvironmentStyle,
    retrieveEnvironment,
    STORAGE_EnvironmentTheme,
    type TYPE_EnvironmentTheme
} from "~utils/global/environmentType";
import MessageManager from "~utils/global/MessageManager";
import { MessageType } from "~utils/types/Message";
import type { useSnackbar } from "notistack";

class EnvironmentGuardButton extends ToolPanelButton {
    static id = "environmentguard";
    constructor() {
        super("environmentguard", "Environment Guard", () => ShieldIcon, 360);
        this.description = (
            <>
                <Typography>
                    <i>Makes an environment refuse changes, so a stray click cannot land in production.</i>
                </Typography>
                <Typography>
                    Blocks <b>write requests</b> to the Web API, dims the <b>command bar</b> except Refresh and
                    Check Access, locks <b>form fields</b>, refuses <b>saves</b>, and logs what it stopped.
                </Typography>
                <Typography>
                    Every guard is <u>individually togglable per environment</u>, and all of them are on by default
                    once an environment is identified as <b>Production</b>.
                </Typography>
                <Typography>
                    This is an <b>accident guard, not a security control</b>: it stops this browser while the
                    extension is on. It does nothing about the API from elsewhere, or a disabled extension.
                </Typography>
            </>
        );
    }

    async onExtensionLoad(snackbarProviderContext: ReturnType<typeof useSnackbar>) {
        const theme: TYPE_EnvironmentTheme | null = await MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
            key: STORAGE_EnvironmentTheme
        });
        const environment = await retrieveEnvironment();
        const style = resolveEnvironmentStyle({ ...defaultEnvironmentTheme, ...theme }, environment);

        if (!style?.warnOnLoad) return;

        const active = [
            style.blockWrites && "writes blocked",
            style.lockCommandBar && "command bar locked",
            style.lockFields && "fields locked",
            style.preventSave && "saves refused"
        ].filter(Boolean);

        if (active.length === 0) return;

        snackbarProviderContext.enqueueSnackbar(
            <>
                <b>{style.label}</b> is guarded: {active.join(", ")}.
            </>,
            { variant: "warning" }
        );
    }
}

export default EnvironmentGuardButton;
