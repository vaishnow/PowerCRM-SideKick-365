export class Env {
    static DEBUG = true;
}

export const DEBUG_MODE = false;

export const PROJECT_PREFIX = "d365-sidekick-";

export const STORAGE_ListName = "processListOrdered";
export const STORAGE_ForegroundPanes = "isPanesForeground";

export const STORAGE_DontShowInfo = "dontShowInfo";
export type TYPE_DontShowInfo = { [infoName: string]: boolean };

export const DRAWER_CONTAINER_ID = "drawercontainer";

export const APPLICATION_NAME = "PowerCRM SideKick 365";
export const MAIN_MENU_ID = "d365-sidekick-mainmenu";

export const MESSAGE_SOURCE_WebPage = `${PROJECT_PREFIX}-webPage`;
export const MESSAGE_SOURCE_Content = `${PROJECT_PREFIX}-content`;

export const STORAGE_WebEditorFavFiles = "webEditorFavFiles";
export const STORAGE_NavigationFavorites = "navigationFavorites";

export const STORAGE_CloneIgnoredFields = "cloneIgnoredFields";

export const BRIDGE_SUFFIX = "bridge-up";
export const LOCKDOWN_TOGGLE_EVENT = `${PROJECT_PREFIX}lockdowntoggle`;
export const EXTENSION_STORAGE_SUFFIX = "extensionid";

export const isFirefox = typeof navigator !== "undefined" && /firefox/i.test(navigator.userAgent)