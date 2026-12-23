import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import BugReportIcon from "@mui/icons-material/BugReport";
import CloseIcon from "@mui/icons-material/Close";
import ExtensionIcon from "@mui/icons-material/Extension";
import GitHubIcon from "@mui/icons-material/GitHub";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import StarIcon from "@mui/icons-material/Star";
import {
    alpha,
    Badge,
    Box,
    Button,
    createTheme,
    Divider,
    Drawer,
    IconButton,
    Paper,
    StyledEngineProvider,
    ThemeProvider,
    Tooltip,
    Typography
} from "@mui/material";
import Stack from "@mui/material/Stack";
import { SnackbarProvider, useSnackbar } from "notistack";
import React, { useCallback, useEffect, useMemo, useState } from "react";

import { type StorageConfiguration } from "~/utils/types/StorageConfiguration";
import { WandMainIcon } from "~icons/WandMainIcon";
import type { ToolPanelButton } from "~utils/global/.toolPanelButton";

import packageJson from "../../package.json";
import { KoFiIcon } from "../icons/BuyMeACoffee";
import BlackWhiteIconButton from "../utils/components/BlackWhiteIconButton";
import CommandPalette from "../utils/components/CommandPalette";
import DetailsSnackbar from "../utils/components/DetailsSnackbar";
import OpenOptionsButton from "../utils/components/OpenOptionsButton";
import PanelDrawerItem from "../utils/components/PanelDrawer/PanelDrawerItem";
import { debugLog, getBridgeEventName, GetExtensionId, isArraysEquals, setStyle } from "../utils/global/common";
import MessageManager from "../utils/global/MessageManager";
import {
    BarStyle,
    defaultEnvironmentTheme,
    resolveEnvironmentStyle,
    ENVIRONMENT_THEME_CHANGED_EVENT,
    STORAGE_EnvironmentTheme,
    type EnvironmentInfo,
    type EnvironmentStyle,
    type TYPE_EnvironmentTheme
} from "../utils/global/environmentType";
import SpDevToolsContextProvider, { useSpDevTools } from "../utils/global/spContext";
import {
    APPLICATION_NAME,
    MAIN_MENU_ID,
    PROJECT_PREFIX,
    STORAGE_ForegroundPanes,
    STORAGE_ListName
} from "../utils/global/var";
import { installRequestObserver, installSaveBlock } from "./environmentGuard/guard";
import { useEnvironment } from "../utils/hooks/use/useEnvironment";
import { MessageType } from "../utils/types/Message";
import { defaultToolList, getToolButton } from "./buttonList";

export const MainScreen: React.FunctionComponent = () => {
    const detectedEnvironment = useEnvironment();
    const [environmentTheme, setEnvironmentTheme] = useState<TYPE_EnvironmentTheme | null>(null);
    // Acting on the defaults before the stored settings arrive would clear an armed write block.
    const environment = environmentTheme ? detectedEnvironment : null;

    useEffect(() => {
        const load = () => {
            MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
                key: STORAGE_EnvironmentTheme
            }).then(function (response: TYPE_EnvironmentTheme | null) {
                setEnvironmentTheme({ ...defaultEnvironmentTheme, ...response });
            });
        };

        load();
        // The editors live in their own roots, so a save there only reaches us through this event.
        window.addEventListener(ENVIRONMENT_THEME_CHANGED_EVENT, load);
        return () => window.removeEventListener(ENVIRONMENT_THEME_CHANGED_EVENT, load);
    }, []);

    const environmentStyle = useMemo(
        () => resolveEnvironmentStyle(environmentTheme ?? defaultEnvironmentTheme, environment),
        [environmentTheme, environment]
    );

    const theme = useMemo(
        () =>
            environmentStyle
                ? createTheme({ palette: { primary: { main: environmentStyle.color } } })
                : createTheme(),
        [environmentStyle]
    );

    return (
        // <React.StrictMode>
        <StyledEngineProvider injectFirst>
            <ThemeProvider theme={theme}>
                <SnackbarProvider
                    dense
                    maxSnack={5}
                    Components={{
                        detailsFile: DetailsSnackbar
                    }}>
                    <SpDevToolsContextProvider>
                        <MainScreenCustomPanel
                            environment={environment}
                            environmentStyle={environmentStyle}
                        />
                    </SpDevToolsContextProvider>
                </SnackbarProvider>
            </ThemeProvider>
        </StyledEngineProvider>
        // </React.StrictMode>
    );
};

const DRAWER_BUTTON_CONTAINER_WIDTH = 47;
const MAIN_MENU_WIDTH = 322;

type MainScreenCustomPanelProps = {
    environment: EnvironmentInfo | null;
    environmentStyle: EnvironmentStyle | null;
};

const MainScreenCustomPanel: React.FunctionComponent<MainScreenCustomPanelProps> = (
    props: MainScreenCustomPanelProps
) => {
    const { environment, environmentStyle } = props;

    const { enqueueSnackbar } = useSnackbar();

    // A solid bar paints over the primary colour, so its contents have to switch to the contrast colour.
    const isSolidBar = environmentStyle?.barStyle === BarStyle.Solid;
    const barBackground = isSolidBar
        ? environmentStyle.color
        : environmentStyle?.barStyle === BarStyle.Tint
          ? alpha(environmentStyle.color, 0.08)
          : "background.paper";

    const [isMainDrawerOpened, setIsMainDrawerOpened] = useState<boolean>(true);

    const [panelOpenedId, setPanelOpenedId] = useState<string | null>(null);

    const [processesList, setProcessesList] = useState<StorageConfiguration[]>([]);
    const [openedProcesses, setOpenedProcesses] = useState<{
        [processId: string]: ToolPanelButton;
    }>({});
    const [openedProcessesBadge, setOpenedProcessesBadge] = useState<{
        [processId: string]: React.ReactNode | null;
    }>({});

    // Pinned tools closed with x: the button stays, the tool is unmounted until reopened.
    const [closedPinned, setClosedPinned] = useState<string[]>([]);

    const [isForegroundPanes, setIsForegroundPanes] = useState<boolean>(false);

    useEffect(() => {
        MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
            key: STORAGE_ListName
        }).then(function (response: StorageConfiguration[]) {
            if (
                response &&
                isArraysEquals(
                    response.map((t) => t.id),
                    defaultToolList.map((t) => t.id)
                )
            ) {
                setProcessesList(response);
                return;
            } else {
                MessageManager.sendMessage(MessageType.SETCONFIGURATION, {
                    key: STORAGE_ListName,
                    configurations: defaultToolList
                });
                setProcessesList(defaultToolList);
            }
        });

        MessageManager.sendMessage(MessageType.GETCONFIGURATION, {
            key: STORAGE_ForegroundPanes
        }).then(function (response: boolean | null) {
            setIsForegroundPanes(response ?? false);
        });
    }, []);

    useEffect(() => {
        const setPageStyle = async () => {
            let drawerButtonWidth = isMainDrawerOpened ? DRAWER_BUTTON_CONTAINER_WIDTH : 0;

            setStyle(document, "drawerbuttonsmain", {
                "#shell-container": [`width: calc(100% - ${drawerButtonWidth}px)`]
            });

            let dynamicsmainscreenWidth = 0;
            if (!isForegroundPanes && panelOpenedId !== null && isMainDrawerOpened) {
                if (panelOpenedId !== MAIN_MENU_ID && openedProcesses[panelOpenedId].widthNumber > 0) {
                    dynamicsmainscreenWidth = openedProcesses[panelOpenedId].widthNumber;
                } else {
                    dynamicsmainscreenWidth = MAIN_MENU_WIDTH;
                }
            }
            setStyle(document, "resizedynamicsmainscreen", {
                "#ApplicationShell > *:not(*:first-child)": [`width: calc(100% - ${dynamicsmainscreenWidth}px)`],
                // "#mainContent > *:first-child": [`width: calc(100% - ${dynamicsmainscreenWidth}px)`],
                "[id^=DialogContainer]": [`width: calc(100% - ${dynamicsmainscreenWidth}px)`],
                // "[id^=DialogContainer]": [`width: calc(100% - ${drawerButtonWidth}px - ${dynamicsmainscreenWidth}px)`],
                "[id*=__flyoutRootNode] > div > div": ["z-index: 1200"]
            });
        };

        setPageStyle();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [panelOpenedId, isForegroundPanes, isMainDrawerOpened]);

    useEffect(() => {
        // CSS rather than setDisabled: a stylesheet keeps applying to re-rendered DOM on its own.
        const rules: { [selector: string]: string[] } = {};

        if (environmentStyle?.lockCommandBar) {
            // The whole bar, not its buttons: D365 handles the click on a wrapper, so making only
            // the button inert let the click fall through to that wrapper and still fire.
            // A descendant can re-enable itself with pointer-events:auto, so the allowlist survives.
            rules['[data-id="CommandBar"]'] = ["pointer-events: none", "opacity: 0.5"];
            // topBar is a data-id, not an id - verified against a live org.
            rules['[data-id="topBar"] [data-id="CommandBar"]'] = ["pointer-events: auto", "opacity: 1"];
            rules[
                '[data-id="CommandBar"] button[data-id$=".RefreshModernButton"],[data-id="CommandBar"] button[data-id$=".CheckAccess"]'
            ] = ["pointer-events: auto", "opacity: 1"];
        }
        if (environmentStyle?.lockFields) {
            rules['[data-id*="fieldControl"]'] = ["pointer-events: none"];
        }

        setStyle(document, "environmentguard", rules);
    }, [environmentStyle]);

    useEffect(() => {
        if (!environmentStyle?.preventSave) return;
        return installSaveBlock();
    }, [environmentStyle]);

    useEffect(() => {
        const clientUrl = environment?.url;
        if (!clientUrl || !environmentStyle?.logBlocked) return;

        let warned = false;
        return installRequestObserver(clientUrl, () => {
            if (warned) return;
            warned = true; // One toast per page load; the tool's log carries the rest.
            enqueueSnackbar("A write request was blocked or failed. See Environment Guard.", {
                variant: "warning"
            });
        });
    }, [environment, environmentStyle, enqueueSnackbar]);

    useEffect(() => {
        const clientUrl = environment?.url;
        if (!clientUrl) return;

        MessageManager.sendMessage(
            environmentStyle?.blockWrites ? MessageType.SETWRITEBLOCK : MessageType.CLEARWRITEBLOCK,
            { clientUrl: clientUrl }
        );
    }, [environment, environmentStyle]);

    useEffect(() => {
        const borderWidth = environmentStyle?.borderWidth ?? 0;
        setStyle(document, "environmenttypeborder", {
            "#ApplicationShell": [
                `border: ${borderWidth}px solid ${environmentStyle?.color ?? "transparent"}`,
                "box-sizing: border-box"
            ]
        });
    }, [environmentStyle]);

    useEffect(() => {
        if (panelOpenedId && openedProcesses[panelOpenedId] && !openedProcesses[panelOpenedId].isPanelProcess) {
            openedProcesses[panelOpenedId].execute();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [panelOpenedId]);

    useEffect(() => {
        processesList
            .filter((processid) => processid.startOnLoad)
            .sort((processA, processB) => processA.startOnPosition! - processB.startOnPosition!)
            .forEach((processid, index) => {
                const process = getToolButton(processid.id);
                if (!process) return;
                setOpenedProcesses((prev) => ({
                    ...prev,
                    [process.prefixedId]: process
                }));
                setOpenedProcessesBadge((prevBadge) => ({
                    ...prevBadge,
                    [process.prefixedId]: null
                }));
                if (processid.expand) {
                    setPanelOpenedId(process.prefixedId);
                }
            });
    }, [processesList]);

    const togglePanelDrawer = (processid: string) => {
        setClosedPinned((prev) => prev.filter((id) => id !== processid));
        setPanelOpenedId((prev) => (prev !== processid ? processid : null));
    };

    const openProcess = useCallback((process: ToolPanelButton) => {
        setOpenedProcesses((prev) => {
            const alreadyOpenedProcess: ToolPanelButton | undefined = prev[process.prefixedId];
            if (!alreadyOpenedProcess) {
                togglePanelDrawer(process.prefixedId);
                setOpenedProcessesBadge((prevBadge) => ({
                    ...prevBadge,
                    [process.prefixedId]: null
                }));
                return { ...prev, [process.prefixedId]: process };
            }
            togglePanelDrawer(alreadyOpenedProcess.prefixedId);
            return prev;
        });
    }, []);

    const closeProcess = useCallback((processId: string) => {
        if (processesList.some((process) => process.id === processId && process.startOnLoad)) {
            setPanelOpenedId(null);
            setOpenedProcessesBadge((prev) => ({ ...prev, [processId]: null }));
            setClosedPinned((prev) => [...prev, processId]);
            return;
        }
        setOpenedProcesses((prev) => {
            const processToCloseIndex: ToolPanelButton | undefined = prev[processId];
            if (!processToCloseIndex) {
                return prev;
            }
            // processToCloseIndex.onProcessClose();
            setPanelOpenedId(null);
            setOpenedProcessesBadge((prevBadges) => {
                const { [processId]: _, ...copyBadge } = prevBadges;
                return copyBadge;
            });
            const { [processId]: _, ...copy } = prev;
            return copy;
        });
    }, [processesList]);

    const toolsButton = useMemo(
        () =>
            processesList
                ?.filter((process) => !process.hidden)
                .map((process, index) => {
                    const toolButton = getToolButton(process.id);
                    if (!toolButton) return null;
                    if (toolButton.openable) {
                        return toolButton.getOpeningButton(openProcess);
                    } else {
                        return toolButton.getFunctionButton();
                    }
                }),
        [processesList, openProcess]
    );

    const onDragEnd = (result: DropResult) => {
        if (!result.destination) {
            return;
        }

        if (
            result.destination.index === result.source.index &&
            result.destination.droppableId === result.source.droppableId
        ) {
            return;
        }

        setOpenedProcesses((previousProcessList) => {
            const processIdList = Object.keys(previousProcessList);
            const originalProcessIndex = result.source!.index;
            const futureProcessIndex = result.destination!.index;

            const removedKey = processIdList.splice(originalProcessIndex, 1);
            processIdList.splice(futureProcessIndex, 0, ...removedKey);

            return processIdList.reduce<typeof previousProcessList>((obj, key) => {
                obj[key] = previousProcessList[key];
                return obj;
            }, {});
        });
    };

    return (
        <>
            <Drawer
                open={isMainDrawerOpened}
                anchor={"right"}
                hideBackdrop
                sx={{
                    width: DRAWER_BUTTON_CONTAINER_WIDTH,
                    flexShrink: 0
                }}
                PaperProps={{
                    sx: {
                        width: DRAWER_BUTTON_CONTAINER_WIDTH,
                        bgcolor: barBackground
                        // backgroundColor: "rgb(246,247,248)"
                    }
                }}
                variant="persistent">
                <Stack direction="column" justifyContent="space-between" height="100%" pb={6}>
                    <Stack direction="column">
                        <Tooltip
                            title={
                                <Stack direction="column">
                                    <Typography variant="h6">{APPLICATION_NAME}</Typography>
                                    {environment && (
                                        <>
                                            <Typography variant="body2">{environment.friendlyName}</Typography>
                                            <Typography variant="body2">
                                                {environment.type} - v{environment.version}
                                            </Typography>
                                        </>
                                    )}
                                </Stack>
                            }
                            placement="left"
                            disableInteractive>
                            <Button
                                key={`${MAIN_MENU_ID}-processButton`}
                                onClick={() => togglePanelDrawer(MAIN_MENU_ID)}
                                sx={{
                                    minWidth: "unset",
                                    aspectRatio: "1 / 1",
                                    borderRadius: 0,
                                    boxShadow: "unset",
                                    color: isSolidBar ? "primary.contrastText" : undefined
                                }}>
                                <WandMainIcon sx={{ fontSize: 25 }} />
                            </Button>
                        </Tooltip>

                        <Divider />

                        <DragDropContext onDragEnd={onDragEnd}>
                            <Droppable droppableId={MAIN_MENU_ID + "droppable"} key={MAIN_MENU_ID + "droppable"}>
                                {(providerDroppable) => (
                                    <Stack
                                        direction="column"
                                        ref={providerDroppable.innerRef}
                                        {...providerDroppable.droppableProps}>
                                        {Object.values(openedProcesses).map((process, index) => {
                                            const badgeValue = openedProcessesBadge[process.prefixedId];
                                            const hasBadge = badgeValue !== null;

                                            return (
                                                <Draggable
                                                    draggableId={process.prefixedId}
                                                    index={index}
                                                    key={process.prefixedId + "draggable"}>
                                                    {(providerDraggable) => (
                                                        <Box
                                                            key={process.prefixedId + "-maincontentbox"}
                                                            ref={providerDraggable.innerRef}
                                                            {...providerDraggable.draggableProps}
                                                            {...providerDraggable.dragHandleProps}
                                                            width="100%"
                                                            sx={{
                                                                aspectRatio: "1/1"
                                                            }}>
                                                            <Tooltip
                                                                title={
                                                                    <Typography variant="h6">
                                                                        {process.panelButtonName}
                                                                    </Typography>
                                                                }
                                                                placement="left"
                                                                disableInteractive>
                                                                <Button
                                                                    key={`${process.prefixedId}-processButton`}
                                                                    variant={
                                                                        panelOpenedId === process.prefixedId
                                                                            ? "contained"
                                                                            : "text"
                                                                    }
                                                                    onClick={() =>
                                                                        togglePanelDrawer(process.prefixedId)
                                                                    }
                                                                    fullWidth
                                                                    sx={{
                                                                        minWidth: "unset",
                                                                        aspectRatio: "1 / 1",
                                                                        borderRadius: 0,
                                                                        boxShadow: "unset",
                                                                        color: isSolidBar
                                                                            ? "primary.contrastText"
                                                                            : panelOpenedId === process.prefixedId
                                                                              ? "white"
                                                                              : "black",
                                                                        // contained would fill with the bar colour
                                                                        ...(isSolidBar &&
                                                                            panelOpenedId === process.prefixedId && {
                                                                                bgcolor: "rgba(0, 0, 0, 0.25)"
                                                                            })
                                                                    }}>
                                                                    {hasBadge ? (
                                                                        <Badge
                                                                            badgeContent={badgeValue}
                                                                            color="info"
                                                                            sx={(theme) => ({
                                                                                [`& .${PROJECT_PREFIX}Badge-badge`]: {
                                                                                    aspectRatio: "1 / 1",
                                                                                    border: `2px solid ${theme.palette.background.paper}`
                                                                                }
                                                                            })}>
                                                                            {process.panelButtonIcon}
                                                                        </Badge>
                                                                    ) : (
                                                                        process.panelButtonIcon
                                                                    )}
                                                                </Button>
                                                            </Tooltip>
                                                        </Box>
                                                    )}
                                                </Draggable>
                                            );
                                        })}
                                        {providerDroppable.placeholder}
                                    </Stack>
                                )}
                            </Droppable>
                        </DragDropContext>
                    </Stack>
                    {environmentStyle?.showLabel && (
                        <Typography
                            variant="caption"
                            textAlign="center"
                            color={environmentStyle.color}
                            fontWeight="bold"
                            lineHeight={1}
                            py={1}
                            sx={{
                                writingMode: "vertical-rl",
                                alignSelf: "center",
                                userSelect: "none",
                                cursor: "default"
                            }}>
                            {environmentStyle.label}
                        </Typography>
                    )}

                    <Typography
                        sx={{
                            writingMode: "vertical-rl",
                            px: 1,
                            color: "silver",
                            userSelect: "none",
                            cursor: "default"
                        }}>
                        Hide <ArrowDownwardIcon />
                    </Typography>
                </Stack>
            </Drawer>

            <PanelDrawerItem width={MAIN_MENU_WIDTH} open={isMainDrawerOpened && panelOpenedId === MAIN_MENU_ID}>
                <>
                    <Typography variant="h5" padding={"15px 15px 5px 15px"} sx={{ userSelect: "none" }}>
                        {APPLICATION_NAME}
                    </Typography>

                    <Stack
                        spacing={0.5}
                        width="-webkit-fill-available"
                        padding="10px"
                        pb="5px"
                        height="calc(100% - 63px)"
                        justifyContent="space-between">
                        <Stack spacing={0.5} width="-webkit-fill-available" overflow="auto">
                            {toolsButton.length > 0 && toolsButton.every((t) => t) ? (
                                toolsButton
                            ) : (
                                <>
                                    <Typography>
                                        It seems there was a problem retrieving the tools list. Try resetting the tools
                                        list by clicking on the extensions button (
                                        <ExtensionIcon fontSize="inherit" />) in your browser toolbar and opening the
                                        extension, which will show you the options.
                                    </Typography>
                                    <OpenOptionsButton variant="contained" />
                                </>
                            )}
                        </Stack>

                        <MainScreenFooter />
                    </Stack>
                </>
            </PanelDrawerItem>

            {Object.values(openedProcesses)
                .filter((process) => process.isPanelProcess && !closedPinned.includes(process.prefixedId))
                .map((process) => {
                    return (
                        <DrawerTool
                            key={`${process.prefixedId}-drawertool`}
                            closeProcess={closeProcess}
                            panelOpenedId={isMainDrawerOpened ? panelOpenedId : null}
                            process={process}
                            setOpenedProcessesBadge={setOpenedProcessesBadge}
                        />
                    );
                })}

            <CommandPalette
                tools={processesList.filter((p) => !p.hidden).map((p) => getToolButton(p.id)).filter(Boolean)}
                onSelect={(tool) => {
                    setIsMainDrawerOpened(true);
                    openProcess(tool);
                }}
            />

            <Box position={"static"}>
                <Tooltip placement="left" title={<Typography variant="caption">{isMainDrawerOpened ? "Hide" : "Show"} {APPLICATION_NAME} toolbar and panels</Typography>}>
                <Button
                    onClick={() => setIsMainDrawerOpened((prev) => !prev)}
                    sx={{
                        position: "fixed",
                        bgcolor: "background.paper",
                        borderRadius: "20px 0 0 20px",
                        bottom: 10,
                        right: 0,
                        minWidth: 0,
                        width: DRAWER_BUTTON_CONTAINER_WIDTH * 0.8,
                        height: DRAWER_BUTTON_CONTAINER_WIDTH * 0.8,
                        zIndex: 100000
                    }}>
                    <KeyboardArrowRightIcon
                        sx={{ transition: "transform 0.3s ease-in-out", transform: isMainDrawerOpened ? "scaleX(1)" : "scaleX(-1)" }}
                    />
                </Button>
                </Tooltip>
            </Box>
        </>
    );
};

let clickCount = 0;
let timer: NodeJS.Timeout;
const clickThreshold = 15;
const timeThreshold = 8000;

function MainScreenFooter() {
    const { enqueueSnackbar } = useSnackbar();
    const { isDebug } = useSpDevTools();

    const extensionId = GetExtensionId();

    const handleHiddenAction = useCallback(() => {
        clickCount++;

        if (clickCount === 1) {
            timer = setTimeout(() => {
                clickCount = 0;
            }, timeThreshold);
        } else if (clickCount >= clickThreshold) {
            enqueueSnackbar(`Debug Mode ${!isDebug.value ? "activated" : "deactivated"}.`, { variant: "info" });
            isDebug.toggle();
            clearTimeout(timer);
            clickCount = 0;
        }
    }, [isDebug, enqueueSnackbar]);

    const navigatorType = useMemo(() => {
        if (navigator.userAgent.includes("Firefox")) {
            return "Firefox";
        } else if (navigator.userAgent.includes("Edg")) {
            return "Edge";
        } else {
            return "Chrome";
        }
    }, []);

    const reviewUrl = useMemo(() => {
        switch (navigatorType) {
            case "Edge":
                return `https://microsoftedge.microsoft.com/addons/detail/d365-sidepanel-dev-tools/${extensionId}`;
            case "Chrome":
                return `https://chromewebstore.google.com/detail/d365-sidepanel-dev-tools/${extensionId}/reviews`;
            case "Firefox":
                return "https://addons.mozilla.org/en-US/firefox/addon/powercrm-sidekick-365/";
            default:
                return "";
        }
    }, [navigatorType]);

    return (
        <Paper elevation={0}>
            <Stack direction="column">
                <Divider />
                <Stack spacing={1} mt="5px" direction="row" alignItems="center" ml="auto">
                    <Tooltip title={<Typography>Send a review</Typography>} arrow disableInteractive>
                        <a href={reviewUrl} target="_blank" rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#FDCC0D">
                                <StarIcon fontSize="inherit" sx={{ stroke: "black" }} />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    <Tooltip
                        title={<Typography fontFamily="'Cookie',cursive">Buy me a Ko-fi</Typography>}
                        arrow
                        disableInteractive>
                        <a href="https://ko-fi.com/sofianeguezzar" target="_blank" rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#0388a6">
                                <KoFiIcon fontSize="inherit" sx={{ height: "15px" }} />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    {/* <Tooltip title={<Typography fontFamily="'Cookie',cursive">Buy me a coffee</Typography>} arrow disableInteractive>
                        <a href='https://buymeacoffee.com/sofiane.guezzar' target="_blank" rel="noreferrer">
                            <BlackWhiteIconButton size="small" color='#0388a6'>
                                <BuyMeACoffeeIcon fontSize="inherit" sx={{ height: '15px' }} />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip> */}
                    <Tooltip title={<Typography>Github project</Typography>} arrow disableInteractive>
                        <a href="https://github.com/SofianeGUEZZAR/PowerCRM-SideKick-365" target="_blank" rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#2dba4e">
                                <GitHubIcon fontSize="inherit" />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    <Tooltip title={<Typography>Report an issue</Typography>} arrow disableInteractive>
                        <a
                            href="https://github.com/SofianeGUEZZAR/PowerCRM-SideKick-365/issues/new"
                            target="_blank"
                            rel="noreferrer">
                            <BlackWhiteIconButton size="small" color="#df5050">
                                <BugReportIcon fontSize="inherit" />
                            </BlackWhiteIconButton>
                        </a>
                    </Tooltip>
                    <Divider orientation="vertical" flexItem />
                    <Typography
                        variant="caption"
                        color="grey"
                        textAlign="end"
                        sx={{ userSelect: "none" }}
                        onClick={handleHiddenAction}>
                        v{packageJson.version}
                    </Typography>
                </Stack>
            </Stack>
        </Paper>
    );
}

interface DrawerToolProps {
    process: ToolPanelButton;
    setOpenedProcessesBadge: (
        value: React.SetStateAction<{
            [processid: string]: React.ReactNode | null;
        }>
    ) => void;
    closeProcess: (processId: string) => void;
    panelOpenedId: string | null;
}
function DrawerTool(props: DrawerToolProps) {
    const { process, setOpenedProcessesBadge, closeProcess, panelOpenedId } = props;

    const verticalTitle = useMemo(() => process.widthNumber < 100 && process.widthNumber > 0, [process]);

    const setBadgeInner = useCallback(
        (content: React.ReactNode | null) => {
            setOpenedProcessesBadge((prevBadge) => {
                const copyBadge = { ...prevBadge };
                copyBadge[process.prefixedId] = content;
                return copyBadge;
            });
        },
        [setOpenedProcessesBadge, process]
    );

    useEffect(() => {
        const eventName = getBridgeEventName(process.prefixedId);

        const callback = (e: Event) => {
            const { badgeContent } = (e as CustomEvent).detail;
            setBadgeInner(badgeContent);
        };

        window.addEventListener(eventName, callback, false);

        return () => window.removeEventListener(eventName, callback, false);
    }, [setBadgeInner]);

    const width = useMemo(() => {
        if (typeof process.width === "string") {
            if (process.width.endsWith("%")) {
                return `calc(${process.width} - (${DRAWER_BUTTON_CONTAINER_WIDTH}px * (${parseInt(process.width)} / 100)))`;
            } else {
                return parseInt(process.width);
            }
        } else {
            return process.width;
        }
    }, [process.width]);

    return (
        <PanelDrawerItem
            key={`${process.prefixedId}-processPanel`}
            width={width}
            open={panelOpenedId === process.prefixedId}>
            <Stack direction="column" width="100%" height="100%">
                <Stack
                    direction={verticalTitle ? "column-reverse" : "row"}
                    padding={"15px 15px 5px 15px"}
                    justifyContent="space-between"
                    sx={{ userSelect: "none" }}>
                    <Typography
                        variant="h5"
                        sx={{
                            writingMode: verticalTitle ? "vertical-lr" : "unset"
                        }}>
                        {process.menuButtonName}
                    </Typography>
                    <IconButton onClick={() => closeProcess(process.prefixedId)}>
                        <CloseIcon />
                    </IconButton>
                </Stack>

                <Stack id={process.prefixedId} flex="1 1 auto" minHeight={0}>
                    {/* {process.getProcess(setBadgeInner)} */}
                </Stack>
            </Stack>
        </PanelDrawerItem>
    );
}

debugLog("Main loaded");
