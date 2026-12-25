import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import React from "react";
import OpenRecordButton from "~utils/components/OpenRecordButton";
import type { ActiveUser } from "~utils/types/ActiveUser";

import { groupRoles, roleSource } from "../../userSecurity/privileges";

interface RolesDisplayListProps {
    user: ActiveUser;
    /** Three of the four mount points are tooltips or snackbars, where a click target is unreachable. */
    interactive?: boolean;
}
const RolesDisplayList = React.memo((props: RolesDisplayListProps) => {
    const { user, interactive } = props;

    return (
        <List
            dense
            subheader={
                <>
                    <b>User roles</b>:
                </>
            }
            sx={{ fontSize: "1.15em" }}>
            {groupRoles(user).map((role) => (
                <ListItem
                    key={role.id}
                    sx={{ display: "list-item", pt: 0, pb: 0 }}
                    secondaryAction={
                        interactive && (
                            <OpenRecordButton entityName="role" recordId={role.roleids[0]} tooltip="Open role" />
                        )
                    }>
                    <ListItemText
                        primary={
                            <>
                                {role.name}{" "}
                                {role.teams.length > 0 && (
                                    <Typography sx={{ opacity: 0.75 }} variant="caption">
                                        ({roleSource(role)})
                                    </Typography>
                                )}
                            </>
                        }
                    />
                </ListItem>
            ))}
            {!user.teamsRoles && (
                <ListItem sx={{ display: "list-item", pt: 0, pb: 0 }}>
                    <ListItemText primary={<i>Fetching teams security roles...</i>} />
                </ListItem>
            )}
        </List>
    );
});

export default RolesDisplayList;