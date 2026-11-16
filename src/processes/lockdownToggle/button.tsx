import LockOpenIcon from "@mui/icons-material/LockOpen";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";
import { LOCKDOWN_TOGGLE_EVENT } from "~utils/global/var";

class LockdownToggle extends ToolPanelButton {
    static id = "lockdowntoggle";
    constructor() {
        super("lockdowntoggle", "Unlock / Lock Environment", () => LockOpenIcon, 1, false);
        this.panelButtonName = (
            <>
                <Typography>
                    Release the environment lock, or put it back.
                </Typography>
                <Typography>
                    <b>Click here to toggle</b>
                </Typography>
            </>
        );
        this.description = (
            <>
                <Typography>
                    <i>Escape hatch for a locked environment.</i>
                </Typography>
                <Typography>
                    When an environment is locked in the <b>Environment Theme</b> tool, its command bars and fields
                    stop responding to clicks. This button releases that lock so you can work, and locks it again.
                </Typography>
                <Typography>
                    The release <u>lasts until the page reloads</u>, so the lock comes back on its own.
                </Typography>
                <Typography>
                    The lock is an <b>accident guard</b>, not a security control: it only blocks clicks, and does
                    nothing about the Web API, keyboard shortcuts or a disabled extension.
                </Typography>
            </>
        );
    }

    execute(): void {
        window.dispatchEvent(new CustomEvent(LOCKDOWN_TOGGLE_EVENT));
    }
}

export default LockdownToggle;
