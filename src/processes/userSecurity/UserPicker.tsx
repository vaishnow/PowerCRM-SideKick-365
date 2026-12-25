import Autocomplete from "@mui/material/Autocomplete";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import { useDebounceValue } from "usehooks-ts";

import { RetrieveRecordsByPrimaryAttributeOrGuid } from "../../utils/hooks/XrmApi/RetrieveRecordsByPrimaryAttributeOrGuid";

const SEARCHED_ATTRIBUTES = ["internalemailaddress", "domainname"];

export interface PickedUser {
    systemuserid: string;
    fullname?: string;
    internalemailaddress?: string;
    domainname?: string;
}

function UserPicker(props: { value: PickedUser | null; onPick: (user: PickedUser) => void; placeholder: string }) {
    const { value, onPick, placeholder } = props;

    const [search, setSearch] = useState<string>("");
    const [debouncedSearch] = useDebounceValue(search, 300);
    const searchResults = RetrieveRecordsByPrimaryAttributeOrGuid(
        "systemuser",
        debouncedSearch,
        50,
        SEARCHED_ATTRIBUTES
    );

    return (
        <Autocomplete<PickedUser>
            size="small"
            value={value}
            options={searchResults.entities}
            getOptionLabel={(option) => option.fullname ?? ""}
            isOptionEqualToValue={(option, selected) => option.systemuserid === selected.systemuserid}
            filterOptions={(options) => options}
            onInputChange={(event, input) => setSearch(input)}
            onChange={(event, option) => option && onPick(option)}
            renderOption={(optionProps, option) => (
                <li {...optionProps} key={option.systemuserid}>
                    <ListItemText
                        primary={option.fullname}
                        secondary={option.internalemailaddress || option.domainname}
                        sx={{ m: 0 }}
                    />
                </li>
            )}
            renderInput={(params) => <TextField {...params} size="small" placeholder={placeholder} />}
        />
    );
}

export default UserPicker;
