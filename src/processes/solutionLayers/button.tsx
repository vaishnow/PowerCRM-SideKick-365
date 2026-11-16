import LayersIcon from "@mui/icons-material/Layers";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";

class SolutionLayersButton extends ToolPanelButton {
    static id = "solutionlayers";
    constructor() {
        super("solutionlayers", "Solution Layers", () => LayersIcon, 700);
        this.description = (
            <>
                <Typography>
                    <i>Which solution overrides my change?</i>
                </Typography>
                <Typography>
                    This tool lists the <b>solution layers</b> of a component, top layer first: order, solution,
                    publisher and overwrite time. The top layer is the <b>active</b> one.
                </Typography>
                <Typography>
                    The component is the <b>current table</b> by default. Switch to an <b>attribute</b> of the table,
                    the <b>current form</b> or a <b>web resource</b> by name.
                </Typography>
                <Typography>
                    Click a layer to <b>compare its properties</b> with another layer, or see its raw changes and
                    JSON. This tool is read-only.
                </Typography>
            </>
        );
    }
}

export default SolutionLayersButton;
