export const WIKI_TOPIC_GROUPS = ['Basics', 'City', 'Stores', 'Ballpark', 'Player'] as const;
export type WikiTopicGroup = (typeof WIKI_TOPIC_GROUPS)[number];
