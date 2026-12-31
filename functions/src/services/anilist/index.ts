export interface AnilistApp {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
}

export interface AnilistViewer {
    id: number;
    name: string;
}

const postJson = async <T>(url: string, body: object, headers: Record<string, string> = {}): Promise<T> => {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
        body: JSON.stringify(body),
    });

    if (!response.ok) throw new Error('AniList request failed', { cause: { url, status: response.status } });

    return (await response.json()) as T;
};

/** Trades the one-time login code for the account it belongs to. */
const getViewer = async (code: string, app: AnilistApp): Promise<AnilistViewer> => {
    const { access_token } = await postJson<{ access_token: string }>('https://anilist.co/api/v2/oauth/token', {
        grant_type: 'authorization_code',
        client_id: app.clientId,
        client_secret: app.clientSecret,
        redirect_uri: app.redirectUri,
        code,
    });

    const { data } = await postJson<{ data: { Viewer: AnilistViewer } }>(
        'https://graphql.anilist.co',
        { query: '{ Viewer { id name } }' },
        { Authorization: `Bearer ${access_token}` },
    );

    return data.Viewer;
};

export const Anilist = { getViewer };
