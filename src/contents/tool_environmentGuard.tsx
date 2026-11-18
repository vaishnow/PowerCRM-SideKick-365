import type { PlasmoCSConfig } from "plasmo";

import EnvironmentGuardProcess from "~processes/environmentGuard/tool";
import { buildGetRootContainer } from "~utils/global/toolContentAbstract";

export const config: PlasmoCSConfig = {
    matches: ["*://*/*"],
    world: "MAIN"
};
export const getRootContainer = buildGetRootContainer(EnvironmentGuardProcess);

export default () => null;
