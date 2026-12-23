export interface SecurityRole {
    name: string
    roleid: string
    uniqueid: string
    /** Role of the root business unit this copy comes from. */
    rootroleid?: string
}

export interface TeamsSecurityRole extends SecurityRole {
    teamid:string
    teamname:string
}