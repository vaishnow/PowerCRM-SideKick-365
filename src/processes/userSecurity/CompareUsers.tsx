import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useCallback, useMemo, useState } from "react";

import FilterInput from "../../utils/components/FilterInput";
import MuiVirtuoso from "../../utils/components/MuiVirtuoso";
import { RetrieveUserPrivileges } from "../../utils/hooks/XrmApi/RetrieveUserPrivileges";
import {
    RetrieveUserWithRolesAndTeams,
    type UserWithSecurity
} from "../../utils/hooks/XrmApi/RetrieveUserWithRolesAndTeams";
import { compareUsers, type ComparedRow, type UserPrivilege } from "./privileges";
import UserPicker, { type PickedUser } from "./UserPicker";

const SECTIONS = [
    { type: "Role", label: "Roles" },
    { type: "Team", label: "Teams" },
    { type: "Privilege", label: "Privileges" }
] as const;

const VALUE_WIDTH = 90;

type HeaderItem = { kind: "header"; key: string; label: string; count: number; isTable: boolean; isOpen: boolean };
type ListItem = HeaderItem | { kind: "row"; key: string; row: ComparedRow };

interface CompareUsersProps {
    userSecurity: UserWithSecurity | null;
    privileges: UserPrivilege[];
    isFetching: boolean;
    error: string | null;
}

function CompareUsers(props: CompareUsersProps) {
    const { userSecurity, privileges, isFetching, error } = props;

    const [picked, setPicked] = useState<PickedUser | null>(null);
    const [onlyDifferences, setOnlyDifferences] = useState<boolean>(true);
    const [compareSources, setCompareSources] = useState<boolean>(false);
    const [filter, setFilter] = useState<string>("");
    // Headers flipped from their default: sections start open, tables start closed unless a filter is typed.
    const [toggled, setToggled] = useState<Set<string>>(new Set());

    const [otherSecurity, isOtherUserFetching] = RetrieveUserWithRolesAndTeams(picked?.systemuserid ?? null);
    const [otherPrivileges, isOtherPrivilegesFetching, otherError] = RetrieveUserPrivileges(
        otherSecurity?.user ?? null
    );

    const isLoading = isFetching || isOtherUserFetching || (!!otherSecurity && isOtherPrivilegesFetching);
    const anyError = error ?? otherError;

    // Stays null until both sides are complete: a half-loaded user would show up as differences.
    const rows = useMemo(() => {
        if (!userSecurity || !otherSecurity || isLoading || anyError) return null;
        return compareUsers(
            { ...userSecurity, privileges },
            { ...otherSecurity, privileges: otherPrivileges },
            compareSources
        );
    }, [userSecurity, privileges, otherSecurity, otherPrivileges, isLoading, anyError, compareSources]);

    const items = useMemo(() => {
        const text = filter.trim().toLowerCase();
        const visible = (rows ?? []).filter(
            (row) =>
                (!onlyDifferences || !row.same) &&
                (!text || `${row.name} ${row.action} ${row.table}`.toLowerCase().includes(text))
        );
        return buildItems(visible, toggled, !!text);
    }, [rows, onlyDifferences, filter, toggled]);

    const onFilter = useCallback((text: string) => {
        setFilter(text);
        setToggled(new Set());
    }, []);

    const toggle = (key: string) =>
        setToggled((previous) => {
            const next = new Set(previous);
            if (!next.delete(key)) next.add(key);
            return next;
        });

    const firstName = userSecurity?.user.fullname ?? "";
    const secondName = otherSecurity?.user.fullname ?? "";

    return (
        <>
            <Box pt={1}>
                <UserPicker value={picked} onPick={setPicked} placeholder="Compare with: name, email or Guid" />
            </Box>

            {!picked && (
                <Typography variant="body2" sx={{ opacity: 0.75 }}>
                    Pick a user to see how their roles, teams and privileges differ from {firstName || "this user"}.
                </Typography>
            )}
            {picked && isLoading && !anyError && <LinearProgress />}
            {anyError && (
                <Typography variant="caption" color="error">
                    {anyError}
                </Typography>
            )}

            {rows && (
                <>
                    <Typography variant="body2">
                        Differences:{" "}
                        {SECTIONS.map(({ type, label }, index) => (
                            <span key={type}>
                                {index > 0 && ", "}
                                <b>{rows.filter((row) => row.type === type && !row.same).length}</b>{" "}
                                {label.toLowerCase()}
                            </span>
                        ))}
                    </Typography>

                    <Stack direction="row" flexWrap="wrap" columnGap={1}>
                        <LabelledCheckbox
                            label="Only differences"
                            checked={onlyDifferences}
                            onChange={setOnlyDifferences}
                        />
                        <LabelledCheckbox
                            label="Compare how roles are granted"
                            checked={compareSources}
                            onChange={setCompareSources}
                        />
                    </Stack>

                    <FilterInput
                        fullWidth
                        returnFilterInput={onFilter}
                        placeholder="Filter by role, team, table or action"
                    />

                    {items.length === 0 ? (
                        <Typography variant="body2" pt={1}>
                            {filter.trim()
                                ? "Nothing matches the filter."
                                : "No differences in roles, teams or privileges."}
                        </Typography>
                    ) : (
                        <>
                            <Stack direction="row" px={0.5} borderBottom={1} borderColor="divider">
                                <Box flexGrow={1} />
                                <Value text={firstName} bold />
                                <Value text={secondName} bold />
                            </Stack>
                            <Box flexGrow={1} minHeight={0} position="relative">
                                <MuiVirtuoso
                                    data={items}
                                    computeItemKey={(index, item: ListItem) => item.key}
                                    itemContent={(index, item: ListItem) =>
                                        item.kind === "header" ? (
                                            <Header item={item} onToggle={() => toggle(item.key)} />
                                        ) : (
                                            <Row
                                                row={item.row}
                                                names={[firstName, secondName]}
                                                shaded={!onlyDifferences && !item.row.same}
                                            />
                                        )
                                    }
                                />
                            </Box>
                        </>
                    )}
                </>
            )}
        </>
    );
}

/** One flat list for the virtual scroller: section headers, table headers and the rows of the open ones. */
function buildItems(rows: ComparedRow[], toggled: Set<string>, tablesOpen: boolean): ListItem[] {
    const items: ListItem[] = [];
    const addHeader = (key: string, label: string, count: number, isTable: boolean) => {
        const isOpen = (!isTable || tablesOpen) !== toggled.has(key);
        items.push({ kind: "header", key, label, count, isTable, isOpen });
        return isOpen;
    };
    const addRows = (added: ComparedRow[]) => added.forEach((row) => items.push({ kind: "row", key: row.id, row }));

    SECTIONS.forEach(({ type, label }) => {
        const ofType = rows.filter((row) => row.type === type);
        if (ofType.length === 0 || !addHeader(type, label, ofType.length, false)) return;
        if (type !== "Privilege") {
            addRows(ofType);
            return;
        }

        const byTable = new Map<string, ComparedRow[]>();
        ofType.forEach((row) => byTable.set(row.table, [...(byTable.get(row.table) ?? []), row]));
        Array.from(byTable.keys())
            // Privileges without a table go last.
            .sort((a, b) => Number(!a) - Number(!b) || a.localeCompare(b))
            .forEach((table) => {
                const ofTable = byTable.get(table)!;
                if (addHeader(`table_${table}`, table || "Other", ofTable.length, true)) addRows(ofTable);
            });
    });

    return items;
}

function LabelledCheckbox(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
    return (
        <FormControlLabel
            label={<Typography variant="body2">{props.label}</Typography>}
            control={
                <Checkbox
                    size="small"
                    checked={props.checked}
                    onChange={(event, checked) => props.onChange(checked)}
                    sx={{ p: 0.5 }}
                />
            }
            sx={{ ml: 0 }}
        />
    );
}

function Header(props: { item: HeaderItem; onToggle: () => void }) {
    const { label, count, isTable, isOpen } = props.item;

    return (
        <ButtonBase
            aria-expanded={isOpen}
            onClick={props.onToggle}
            sx={{
                width: "100%",
                justifyContent: "flex-start",
                py: 0.5,
                pl: isTable ? 2 : 0,
                bgcolor: isTable ? undefined : "action.hover"
            }}>
            {isOpen ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
            <Typography variant="body2" fontWeight={isTable ? 500 : 700} noWrap>
                {label} ({count})
            </Typography>
        </ButtonBase>
    );
}

function Row(props: { row: ComparedRow; names: [string, string]; shaded: boolean }) {
    const { row, names, shaded } = props;
    const name = row.action || row.name;
    // One line when both got the role the same way, or when only one of them has it.
    const { firstSource, secondSource } = row;
    const sources =
        firstSource && secondSource && firstSource !== secondSource
            ? [`${names[0]}: ${firstSource}`, `${names[1]}: ${secondSource}`]
            : [firstSource || secondSource].filter(Boolean);

    return (
        <Stack
            direction="row"
            alignItems="center"
            pl={row.type === "Privilege" ? 5 : 2.5}
            pr={0.5}
            py={0.25}
            sx={{ bgcolor: shaded ? "action.selected" : undefined }}>
            <Box flexGrow={1} minWidth={0}>
                <Typography variant="body2" noWrap title={row.name}>
                    {name}
                </Typography>
                {sources.map((source) => (
                    <Typography
                        key={source}
                        variant="caption"
                        display="block"
                        noWrap
                        title={source}
                        sx={{ opacity: 0.75 }}>
                        {source}
                    </Typography>
                ))}
            </Box>
            <Value text={row.first} bold={!row.same} />
            <Value text={row.second} bold={!row.same} />
        </Stack>
    );
}

function Value(props: { text: string; bold: boolean }) {
    return (
        <Typography
            variant="body2"
            noWrap
            title={props.text}
            width={VALUE_WIDTH}
            flexShrink={0}
            textAlign="center"
            fontWeight={props.bold ? 700 : 400}>
            {props.text || "-"}
        </Typography>
    );
}

export default CompareUsers;
