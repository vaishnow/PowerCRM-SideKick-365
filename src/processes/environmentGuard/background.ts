/**
 * Write blocking via declarativeNetRequest DYNAMIC rules.
 *
 * Dynamic rather than session rules on purpose: they are written when the toggle is saved, so the
 * guard is already armed before any page loads. It also keeps us out of impersonation's way, which
 * uses session rules - the two stores do not see each other.
 */

const GUARD_RULE_BASE = 56860000;
const GUARD_RULE_MAX = GUARD_RULE_BASE + 9999;

// The enum is absent on Firefox, same pattern the impersonation rules use for action types.
const POST_METHOD = (chrome.declarativeNetRequest.RequestMethod?.POST ??
    "post") as chrome.declarativeNetRequest.RequestMethod;
const WRITE_METHODS = ["post", "patch", "put", "delete"].map(
    (method) =>
        (chrome.declarativeNetRequest.RequestMethod?.[
            method.toUpperCase() as keyof typeof chrome.declarativeNetRequest.RequestMethod
        ] ?? method) as chrome.declarativeNetRequest.RequestMethod
);

const isGuardRule = (rule: chrome.declarativeNetRequest.Rule) =>
    rule.id >= GUARD_RULE_BASE && rule.id <= GUARD_RULE_MAX;

const blockActionType = () =>
    chrome.declarativeNetRequest.RuleActionType?.BLOCK ??
    ("block" as chrome.declarativeNetRequest.RuleActionType.BLOCK);

const allowActionType = () =>
    chrome.declarativeNetRequest.RuleActionType?.ALLOW ??
    ("allow" as chrome.declarativeNetRequest.RuleActionType.ALLOW);

const xhrResourceType = () =>
    chrome.declarativeNetRequest.ResourceType?.XMLHTTPREQUEST ??
    ("xmlhttprequest" as chrome.declarativeNetRequest.ResourceType.XMLHTTPREQUEST);

function buildRules(clientUrl: string, firstId: number): chrome.declarativeNetRequest.Rule[] {
    const host = new URL(clientUrl).hostname;
    // Full client url, not the bare host: on-prem orgs share a host (/MDCRMDev vs /MDCRM).
    const apiPrefix = `${clientUrl}/api/data/`;

    return [
        {
            id: firstId,
            priority: 1,
            action: { type: blockActionType() },
            condition: {
                urlFilter: apiPrefix,
                requestMethods: WRITE_METHODS,
                initiatorDomains: [host],
                // An omitted resourceTypes targets every frame EXCEPT main_frame. Be explicit.
                resourceTypes: [xhrResourceType()]
            }
        },
        {
            // D365 sends reads through $batch; blocking it breaks grids, lookups and form loads.
            // shortcut: a write nested inside a $batch is not blocked, upgrade needs body inspection.
            id: firstId + 1,
            priority: 2,
            action: { type: allowActionType() },
            condition: {
                urlFilter: `${apiPrefix}*$batch`,
                requestMethods: [POST_METHOD],
                initiatorDomains: [host],
                resourceTypes: [xhrResourceType()]
            }
        }
    ];
}

/** Keeps other organizations' guard rules intact, so several orgs can be guarded at once. */
async function rewriteGuardRules(
    clientUrl: string,
    build: (firstId: number) => chrome.declarativeNetRequest.Rule[]
) {
    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    const guardRules = existing.filter(isGuardRule);
    const apiPrefix = `${clientUrl}/api/data/`;

    const otherOrgRules = guardRules.filter((rule) => !rule.condition.urlFilter?.startsWith(apiPrefix));
    const nextId = otherOrgRules.reduce((max, rule) => Math.max(max, rule.id), GUARD_RULE_BASE) + 1;

    await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: guardRules.map((rule) => rule.id),
        addRules: [...otherOrgRules, ...build(nextId)]
    });
}

export function setWriteBlock(data: { clientUrl: string }) {
    return rewriteGuardRules(data.clientUrl, (firstId) => buildRules(data.clientUrl, firstId));
}

export function clearWriteBlock(data: { clientUrl: string }) {
    return rewriteGuardRules(data.clientUrl, () => []);
}
