import { LIST_TYPE, updateMetadata } from "../../../utils/metadata.js";
import { jsonResponse } from "../../../utils/http.js";

// `?reset=true` clears the list type instead of whitelisting the file.
export async function onRequest(context) {
    const { env, params, request } = context;
    const reset = new URL(request.url).searchParams.get('reset') === 'true';
    const metadata = await updateMetadata(env, params.id, current => {
        current.ListType = reset ? LIST_TYPE.NONE : LIST_TYPE.WHITE;
        return current;
    });

    return jsonResponse(metadata);
}
