import { formatId } from "../../utils/global/common";
import {
    buildHeaders,
    defaultWriteSettings,
    getApiUrl,
    rejectFromResponse,
    rejectFromThrown
} from "../../utils/global/dataverseRequest";

/** One side of a many to many relationship, or the "one" side of a one to many relationship. */
export type RelationshipSource = {
    entityName: string;
    recordId: string;
    navigationPropertyName: string;
};

async function getRecordApiUrl(entityName: string, recordId: string) {
    const { EntitySetName } = await Xrm.Utility.getEntityMetadata(entityName);
    return `${getApiUrl()}${EntitySetName}(${formatId(recordId)})`;
}

async function send(url: string, init: RequestInit) {
    const response = await fetch(url, { ...init, headers: buildHeaders(defaultWriteSettings) }).catch(rejectFromThrown);
    if (!response.ok) await rejectFromResponse(response);
}

export async function linkRecord(source: RelationshipSource, relatedEntityName: string, relatedId: string) {
    const sourceUrl = await getRecordApiUrl(source.entityName, source.recordId);
    await send(`${sourceUrl}/${source.navigationPropertyName}/$ref`, {
        method: "POST",
        body: JSON.stringify({ "@odata.id": await getRecordApiUrl(relatedEntityName, relatedId) })
    });
}

export async function unlinkRecord(source: RelationshipSource, relatedId: string) {
    const sourceUrl = await getRecordApiUrl(source.entityName, source.recordId);
    await send(`${sourceUrl}/${source.navigationPropertyName}(${formatId(relatedId)})/$ref`, { method: "DELETE" });
}
