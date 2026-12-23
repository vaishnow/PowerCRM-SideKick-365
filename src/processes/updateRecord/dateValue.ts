import dayjs, { type Dayjs } from "dayjs";

/** A time-zone-independent value carries a "Z" but is not UTC: read and written as the wall-clock time. */
export const parseDate = (raw: string | null | undefined, behavior?: string): Dayjs | null =>
    raw ? dayjs(behavior === "TimeZoneIndependent" ? raw.replace(/Z$/, "") : raw) : null;

export function serializeDate(value: Dayjs | null, format: string, behavior?: string) {
    if (!value) return null;
    // NaN blocks the launch: null would empty the column.
    if (!value.isValid()) return NaN;
    if (behavior === "TimeZoneIndependent") return value.format("YYYY-MM-DDTHH:mm:ss[Z]");
    return format === "DateOnly" ? value.format("YYYY-MM-DD") : value.toISOString();
}
