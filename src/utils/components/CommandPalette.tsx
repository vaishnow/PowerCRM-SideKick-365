import SearchIcon from "@mui/icons-material/Search";
import Dialog, { dialogClasses } from "@mui/material/Dialog";
import Divider from "@mui/material/Divider";
import InputAdornment from "@mui/material/InputAdornment";
import InputBase from "@mui/material/InputBase";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useEffect, useMemo, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import type { ToolPanelButton } from "../global/.toolPanelButton";
import { Key } from "../global/KeyEnum";
import { isFirefox } from "../global/var";

// Firefox reserves Ctrl+Shift+K for its Web Console.
const HOTKEY = `${isFirefox ? Key.Alt : Key.Control}+${Key.Shift}+k`;
const HOTKEY_LABEL = `${isFirefox ? "Alt" : "Ctrl"}+Shift+K`;

type CommandPaletteProps = {
    tools: ToolPanelButton[];
    onSelect: (tool: ToolPanelButton) => void;
};

function CommandPalette(props: CommandPaletteProps) {
    const { tools, onSelect } = props;
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);

    useHotkeys(HOTKEY, () => setOpen((prev) => !prev), {
        preventDefault: true,
        enableOnFormTags: true,
        enableOnContentEditable: true
    });

    const filtered = useMemo(
        () => tools.filter((tool) => tool.menuButtonName.toLowerCase().includes(search.trim().toLowerCase())),
        [tools, search]
    );

    useEffect(() => {
        if (open) {
            setSearch("");
            setActiveIndex(0);
        }
    }, [open]);

    useEffect(() => {
        listRef.current?.children[activeIndex]?.scrollIntoView({ block: "nearest" });
    }, [activeIndex]);

    const select = (tool: ToolPanelButton | undefined) => {
        if (!tool) return;
        setOpen(false);
        onSelect(tool);
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (filtered.length === 0) return;
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActiveIndex((prev) => (prev + step + filtered.length) % filtered.length);
        } else if (e.key === "Enter") {
            e.preventDefault();
            select(filtered[activeIndex]);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={() => setOpen(false)}
            fullWidth
            maxWidth="xs"
            sx={{ [`& .${dialogClasses.container}`]: { alignItems: "flex-start" } }}
            PaperProps={{ sx: { mt: "12vh", borderRadius: 2, overflow: "hidden" } }}>
            <InputBase
                autoFocus
                fullWidth
                value={search}
                placeholder="Open a tool..."
                onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveIndex(0);
                }}
                onKeyDown={onKeyDown}
                inputProps={{
                    role: "combobox",
                    "aria-expanded": true,
                    "aria-controls": "commandpalette-list",
                    "aria-activedescendant": filtered[activeIndex] ? `commandpalette-${activeIndex}` : undefined
                }}
                startAdornment={
                    <InputAdornment position="start">
                        <SearchIcon />
                    </InputAdornment>
                }
                sx={{ px: 2, py: 1.5, fontSize: "1.1em" }}
            />
            <Divider />
            {filtered.length === 0 ? (
                <Typography color="text.secondary" p={2} textAlign="center">
                    No tool matches "{search}".
                </Typography>
            ) : (
                <List ref={listRef} id="commandpalette-list" role="listbox" dense sx={{ maxHeight: "50vh", overflowY: "auto", p: 0.5 }}>
                    {filtered.map((tool, index) => (
                        <ListItemButton
                            key={tool.prefixedId}
                            id={`commandpalette-${index}`}
                            role="option"
                            aria-selected={index === activeIndex}
                            selected={index === activeIndex}
                            onMouseMove={() => setActiveIndex(index)}
                            onClick={() => select(tool)}
                            sx={{ borderRadius: 1 }}>
                            <ListItemIcon sx={{ minWidth: 36 }}>{tool.menuButtonIcon}</ListItemIcon>
                            <ListItemText primary={tool.menuButtonName} />
                        </ListItemButton>
                    ))}
                </List>
            )}
            <Divider />
            <Stack direction="row" spacing={2} px={2} py={0.75} color="text.secondary">
                <Typography variant="caption">↑↓ navigate</Typography>
                <Typography variant="caption">Enter open</Typography>
                <Typography variant="caption">Esc close</Typography>
                <Typography variant="caption" flex={1} textAlign="right">
                    {HOTKEY_LABEL}
                </Typography>
            </Stack>
        </Dialog>
    );
}

export default CommandPalette;
