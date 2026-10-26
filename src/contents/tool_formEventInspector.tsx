import type { PlasmoCSConfig } from "plasmo";

import FormEventInspectorProcess from "~processes/formEventInspector/tool";
import { buildGetRootContainer } from "~utils/global/toolContentAbstract";

export const config: PlasmoCSConfig = {
    matches: ["*://*/*"],
    world: "MAIN"
};
export const getRootContainer = buildGetRootContainer(FormEventInspectorProcess);

export default () => null;
