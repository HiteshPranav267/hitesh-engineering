import { getTopicIndex } from "@/lib/content";

export const dynamic = "force-static";

/** The topic index behind the notes search, fetched when someone starts to type. */
export const GET = () => Response.json(getTopicIndex());
