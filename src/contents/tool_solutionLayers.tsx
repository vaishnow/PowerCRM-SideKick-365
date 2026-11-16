import type { PlasmoCSConfig } from "plasmo";

import SolutionLayersProcess from "~processes/solutionLayers/tool";
import { buildGetRootContainer } from "~utils/global/toolContentAbstract";

export const config: PlasmoCSConfig = {
    matches: ["*://*/*"],
    world: "MAIN"
};
export const getRootContainer = buildGetRootContainer(SolutionLayersProcess);

export default () => null;
