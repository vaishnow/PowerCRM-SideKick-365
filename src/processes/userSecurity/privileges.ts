import type { ActiveUser } from "../../utils/types/ActiveUser";
import type { SecurityRole } from "../../utils/types/SecurityRole";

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

export interface ComparedRow {
    id: string;
    type: "Role" | "Team" | "Privilege";
    name: string;
    table: string;
    action: string;
    /** What each user has, empty when they do not have it. */
    first: string;
    second: string;
    /** How each user got it, for roles only. */
    firstSource: string;
    secondSource: string;
    same: boolean;
}

export interface GroupedRole {
    id: string;
    name: string;
    /** Every business unit has its own copy of a role, so one role can come with several ids. */
    roleids: string[];
    direct: boolean;
    teams: { teamid: string; teamname: string }[];
}

export const PRIVILEGE_DEPTH_ORDER = ["Basic", "Local", "Deep", "Global"];

// AppendTo has to come before Append, otherwise prvAppendToAccount reads as Append on "ToAccount".
const PRIVILEGE_NAME = /^prv(AppendTo|Append|Assign|Create|Delete|Read|Share|Write)(.+)$/;

const isDeeper = (depth: string, than: string) =>
    PRIVILEGE_DEPTH_ORDER.indexOf(depth) > PRIVILEGE_DEPTH_ORDER.indexOf(than);

/** Lists each role once, however many times the user gets it. */
export function groupRoles(user: ActiveUser): GroupedRole[] {
    const grouped = new Map<string, GroupedRole>();
    const groupOf = (role: SecurityRole) => {
        const id = role.rootroleid ?? role.roleid;
        const group = grouped.get(id) ?? { id, name: role.name, roleids: [], direct: false, teams: [] };
        if (!group.roleids.includes(role.roleid)) group.roleids.push(role.roleid);
        grouped.set(id, group);
        return group;
    };

    user.securityRoles.forEach((role) => {
        groupOf(role).direct = true;
    });
    user.teamsRoles?.forEach((role) => {
        const { teams } = groupOf(role);
        if (!teams.some((team) => team.teamid === role.teamid)) {
            teams.push({ teamid: role.teamid, teamname: role.teamname });
        }
    });

    const roles = Array.from(grouped.values());
    roles.forEach((role) => role.teams.sort((a, b) => a.teamname.localeCompare(b.teamname)));
    return roles.sort((a, b) => a.name.localeCompare(b.name));
}

export function roleSource(role: GroupedRole): string {
    const names = role.teams.map((team) => team.teamname).join(", ");
    return [role.direct && "direct", names && `${role.teams.length > 1 ? "teams" : "team"} ${names}`]
        .filter(Boolean)
        .join(", ");
}

export function mergePrivileges(user: ActiveUser, privilegesByRoleId: Map<string, RolePrivilege[]>): UserPrivilege[] {
    const merged = new Map<string, UserPrivilege>();

    groupRoles(user).forEach((role) => {
        const ofRole = new Map<string, RolePrivilege>();
        role.roleids
            .flatMap((roleid) => privilegesByRoleId.get(roleid) ?? [])
            .forEach((privilege) => {
                const existing = ofRole.get(privilege.privilegeId);
                if (!existing || isDeeper(privilege.depth, existing.depth))
                    ofRole.set(privilege.privilegeId, privilege);
            });

        ofRole.forEach((privilege) => {
            const grant = `${role.name}: ${privilege.depth} (${roleSource(role)})`;
            const existing = merged.get(privilege.privilegeId);
            if (!existing) {
                const [, action = "", table = ""] = PRIVILEGE_NAME.exec(privilege.name) ?? [];
                merged.set(privilege.privilegeId, { ...privilege, action, table, grantedBy: grant });
                return;
            }
            existing.grantedBy += `; ${grant}`;
            if (isDeeper(privilege.depth, existing.depth)) existing.depth = privilege.depth;
        });
    });

    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
}

type Entry = { name: string; value: string; source?: string; table?: string; action?: string };

function compareEntries(
    type: ComparedRow["type"],
    first: Map<string, Entry>,
    second: Map<string, Entry>,
    compareSources = false
): ComparedRow[] {
    return Array.from(new Set([...first.keys(), ...second.keys()]))
        .map((key) => {
            const a = first.get(key);
            const b = second.get(key);
            const { name, table = "", action = "" } = (a ?? b)!;
            return {
                id: `${type}_${key}`,
                type,
                name,
                table,
                action,
                first: a?.value ?? "",
                second: b?.value ?? "",
                firstSource: a?.source ?? "",
                secondSource: b?.source ?? "",
                same: a?.value === b?.value && (!compareSources || a?.source === b?.source)
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}

/** Every role, team and privilege of both users, flagged when both have the same. */
export function compareUsers(first: ComparedUser, second: ComparedUser, compareSources: boolean): ComparedRow[] {
    const roles = ({ user }: ComparedUser) =>
        new Map<string, Entry>(
            groupRoles(user).map((r) => [r.id, { name: r.name, value: "Yes", source: roleSource(r) }])
        );
    const teams = (compared: ComparedUser) =>
        new Map<string, Entry>(compared.teams.map((team) => [team.teamid, { name: team.name, value: "Yes" }]));
    const privileges = (compared: ComparedUser) =>
        new Map<string, Entry>(
            compared.privileges.map((p) => [
                p.privilegeId,
                { name: p.name, value: p.depth, table: p.table, action: p.action }
            ])
        );

    return [
        ...compareEntries("Role", roles(first), roles(second), compareSources),
        ...compareEntries("Team", teams(first), teams(second)),
        ...compareEntries("Privilege", privileges(first), privileges(second))
    ];
}
