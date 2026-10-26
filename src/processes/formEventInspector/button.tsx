import BoltIcon from "@mui/icons-material/Bolt";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";

class FormEventInspectorButton extends ToolPanelButton {
    static id = "formeventinspector";
    constructor() {
        super("formeventinspector", "Form Events", () => BoltIcon, 460);
        this.description = (
            <>
                <Typography>
                    <i>See what code runs on this form.</i>
                </Typography>
                <Typography>
                    Lists the form's <b>script libraries</b> and every <b>OnLoad</b>, <b>OnSave</b>, <b>OnChange</b> and{" "}
                    <b>TabStateChange</b> handler registered on the form definition, read from its form XML.
                </Typography>
                <Typography>
                    Each handler shows its <b>library</b>, whether it is <b>disabled</b>, and whether it receives the{" "}
                    <b>execution context</b>.
                </Typography>
                <Typography>
                    Libraries loaded at runtime but absent from the form definition are listed separately.
                </Typography>
                <Typography>
                    <u>Handlers added at runtime</u> by script cannot be listed: Dynamics exposes no API to read
                    registered handlers back.
                </Typography>
            </>
        );
    }
}

export default FormEventInspectorButton;
