import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import Typography from "@mui/material/Typography";

import { ToolPanelButton } from "~utils/global/.toolPanelButton";

class UserSecurityButton extends ToolPanelButton {
    static id = "usersecurity";
    constructor() {
        super("usersecurity", "User Details", () => AdminPanelSettingsIcon, 500);
        this.description = (
            <>
                <Typography>
                    <i>Know what you can do, and why.</i>
                </Typography>
                <Typography>
                    This tool shows the <b>details</b>, <b>security roles</b>, <b>team memberships</b> and{" "}
                    <b>effective privileges</b> of a user, with the role or team granting each one.
                </Typography>
                <Typography>It opens on the current user, and any other user can be selected or compared.</Typography>
                <Typography>
                    Your own <b>personal settings</b> can be changed from here, and the user record can be opened.
                </Typography>
            </>
        );
    }
}

export default UserSecurityButton;
