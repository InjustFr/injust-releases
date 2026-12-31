export const ColumnKey = {
    PostId: 'post_id',
    AccountId: 'account_id',
    AccountUsername: 'account_username',
    AccountName: 'account_name',
    PageId: 'page_id',
    PageName: 'page_name',
    Description: 'description',
    Duration: 'duration',
    PublishTime: 'publish_time',
    Permalink: 'permalink',
    PostType: 'post_type',
    DataComment: 'data_comment',
    Date: 'date',
    Views: 'views',
    Plays: 'plays',
    Impressions: 'impressions',
    Reach: 'reach',
    Likes: 'likes',
    Comments: 'comments',
    Shares: 'shares',
    Saves: 'saves',
    Follows: 'follows',
    Time: 'time',
    VideoTitle: 'video_title',
    VideoLink: 'video_link',
    PostTime: 'post_time',
    TotalViews: 'total_views',
    VideoViews: 'video_views',
    ProfileViews: 'profile_views',
    Content: 'content',
    VideoPublishTime: 'video_publish_time',
    WatchHours: 'watch_hours',
    Subscribers: 'subscribers',
    Song: 'song',
    ReleaseDate: 'release_date',
    Listeners: 'listeners',
    MonthlyListeners: 'monthly_listeners',
    MonthlyActiveListeners: 'monthly_active_listeners',
    SuperListeners: 'super_listeners',
    Streams: 'streams',
    Followers: 'followers',
    PlaylistAdds: 'playlist_adds',
    Title: 'title',
    Author: 'author',
    DateAdded: 'date_added',
} as const;
export type ColumnKey = (typeof ColumnKey)[keyof typeof ColumnKey];

const ALIASES: Readonly<Record<ColumnKey, readonly string[]>> = {
    post_id: ['Post ID', 'Identifiant de la publication'],
    account_id: ['Account ID', 'Identifiant du compte'],
    account_username: ['Account username', 'Nom d’utilisateur du compte'],
    account_name: ['Account name', 'Nom du compte'],
    page_id: ['Page ID', 'ID de la Page', 'Identifiant de la Page'],
    page_name: ['Page name', 'Nom de la page'],
    description: ['Description', 'Titre'],
    duration: ['Duration (sec)', 'Durée (s)', 'Duration', 'Durée'],
    publish_time: ['Publish time', 'Heure de publication'],
    permalink: ['Permalink', 'Permalien'],
    post_type: ['Post type', 'Type de publication'],
    data_comment: ['Data comment', 'Comment', 'Commentaire des données'],
    date: ['Date'],
    views: ['Views', 'Vues'],
    plays: ['Plays', 'Lectures'],
    impressions: ['Impressions'],
    reach: ['Reach', 'Accounts reached', 'Couverture', 'Comptes touchés'],
    likes: ['Likes', 'J’aime', 'Total likes', 'Total des j’aime'],
    comments: ['Comments', 'Commentaires', 'Total comments', 'Total des commentaires'],
    shares: ['Shares', 'Partages', 'Total shares', 'Total des partages'],
    saves: ['Saves', 'Enregistrements', 'sauvegardes'],
    follows: ['Follows', 'Abonnements'],
    time: ['Time', 'Heure'],
    video_title: ['Video title', 'Titre de la vidéo'],
    video_link: ['Video link', 'Lien de la vidéo'],
    post_time: ['Post time'],
    total_views: ['Total views', 'Total des vues'],
    video_views: ['Video Views', 'Vues des vidéos'],
    profile_views: ['Profile Views', 'Vues du profil'],
    content: ['Content', 'Video', 'Contenu', 'Vidéo'],
    video_publish_time: ['Video publish time', 'Heure de publication de la vidéo'],
    watch_hours: ['Watch time (hours)', 'Durée de visionnage (heures)'],
    subscribers: ['Subscribers'],
    song: ['song'],
    release_date: ['release_date', 'date_de_sortie', 'date de sortie'],
    listeners: ['listeners', 'auditeurs'],
    monthly_listeners: ['monthly listeners', 'auditeurs mensuels'],
    monthly_active_listeners: ['monthly active listeners', 'auditeurs mensuels actifs'],
    super_listeners: ['super listeners', 'super auditeurs'],
    streams: ['streams', 'écoutes'],
    followers: ['followers', 'abonnés'],
    playlist_adds: ['playlist adds', 'ajouts en playlist'],
    title: ['title'],
    author: ['author', 'auteur'],
    date_added: ['date_added', 'date d’ajout'],
};

const UNIT = /\s*\([^()]*\)/gu;

const normalised = (name: string): string =>
    name
        .replace(/^\uFEFF/u, '')
        .normalize('NFC')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .normalize('NFC')
        .replace(/[‘’ʼ`]/gu, "'")
        .replace(UNIT, '')
        .replace(/[\s\u00a0\u202f]+/gu, ' ')
        .trim();

const TABLE: ReadonlyMap<string, ColumnKey> = new Map(
    (Object.entries(ALIASES) as [ColumnKey, readonly string[]][]).flatMap(([key, names]) =>
        names.map((name): [string, ColumnKey] => [normalised(name), key]),
    ),
);

export type ColumnIndex = ReadonlyMap<ColumnKey, number>;

export const HeaderAliases = {
    normalise(name: string): string {
        return normalised(name);
    },

    keyOf(name: string): ColumnKey | null {
        return TABLE.get(normalised(name)) ?? null;
    },

    index(headers: readonly string[]): ColumnIndex {
        const index = new Map<ColumnKey, number>();
        headers.forEach((header, position) => {
            const key = TABLE.get(normalised(header));
            if (key !== undefined && !index.has(key)) {
                index.set(key, position);
            }
        });
        return index;
    },

    label(key: ColumnKey): string {
        return ALIASES[key][0] ?? key;
    },
};
