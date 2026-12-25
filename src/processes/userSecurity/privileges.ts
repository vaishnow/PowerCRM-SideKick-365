import type { ActiveUser } from "../../utils/types/ActiveUser";

export interface RolePrivilege {
    privilegeId: string;
    name: string;
    depth: string;
}

export interface UserPrivilege extends RolePrivilege {
    action: string;
    table: string;
    grantedBy: string;
}

export interface ComparedUser {
    user: ActiveUser;
    teams: { teamid: string; name: string }[];
    privileges: UserPrivilege[];
}

export interface UserDifference {
    id: string;
    type: "Role" | "Team" | "Privilege";
    name: string;
    first: string;
    second: string;
}

export const PRIVILEGE_DEPTH_ORDER = ["Basic", "Local", "Deep", "Global"];

// AppendTo has to come before Append, otherwise prvAppendToAccount reads as Append on "ToAccount".
const PRIVILEGE_NAME = /^prv(AppendTo|Append|Assign|Create|Delete|Read|Share|Write)(.+)$/;

export function mergePrivileges(user: ActiveUser, privilegesByRoleId: Map<string, RolePrivilege[]>): UserPrivilege[] {
    const sources = [
        ...user.securityRoles.map((role) => ({ roleid: role.roleid, label: role.name })),
        ...(user.teamsRoles ?? []).map((role) => ({
            roleid: role.roleid,
            label: `${role.name} (team ${role.teamname})`
        }))
    ];

    const merged = new Map<string, UserPrivilege>();
    sources.forEach(({ roleid, label }) => {
        privilegesByRoleId.get(roleid)?.forEach((privilege) => {
            const grant = `${label}: ${privilege.depth}`;
            const existing = merged.get(privilege.privilegeId);
            if (!existing) {
                const [, action = "", table = ""] = PRIVILEGE_NAME.exec(privilege.name) ?? [];
                merged.set(privilege.privilegeId, { ...privilege, action, table, grantedBy: grant });
                return;
            }
            existing.grantedBy += `; ${grant}`;
            if (PRIVILEGE_DEPTH_ORDER.indexOf(privilege.depth) > PRIVILEGE_DEPTH_ORDER.indexOf(existing.depth)) {
                existing.depth = privilege.depth;
            }
        });
    });

    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
}

type Entries = Map<string, { name: string; value: string }>;

// Every business unit has its own copy of a role, so only the root role id is comparable between users.
function roleEntries(user: ActiveUser): Entries {
    const entries: Entries = new Map();
    const add = (key: string, name: string, source: string) => {
        const existing = entries.get(key);
        entries.set(key, { name, value: existing ? `${existing.value}, ${source}` : source });
    };
    user.securityRoles.forEach((role) => add(role.rootroleid ?? role.roleid, role.name, "Direct"));
    [...(user.teamsRoles ?? [])]
        .sort((a, b) => a.teamname.localeCompare(b.teamname))
        .forEach((role) => add(role.rootroleid ?? role.roleid, role.name, `Team ${role.teamname}`));
    return entries;
}

function diffEntries(type: UserDifference["type"], first: Entries, second: Entries): UserDifference[] {
    return Array.from(new Set([...first.keys(), ...second.keys()]))
        .map((key) => ({
            id: `${type}_${key}`,
            type,
            name: (first.get(key) ?? second.get(key))!.name,
            first: first.get(key)?.value ?? "",
            second: second.get(key)?.value ?? ""
        }))
        .filter((row) => row.first !== row.second)
        .sort((a, b) => a.name.localeCompare(b.name));
}

export function diffUsers(first: ComparedUser, second: ComparedUser): UserDifference[] {
    const teams = (compared: ComparedUser): Entries =>
        new Map(compared.teams.map((team) => [team.teamid, { name: team.name, value: "Yes" }]));
    const privileges = (compared: ComparedUser): Entries =>
        new Map(compared.privileges.map((p) => [p.privilegeId, { name: p.name, value: p.depth }]));

    return [
        ...diffEntries("Role", roleEntries(first.user), roleEntries(second.user)),
        ...diffEntries("Team", teams(first), teams(second)),
        ...diffEntries("Privilege", privileges(first), privileges(second))
    ];
}
