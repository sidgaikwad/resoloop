declare const kind: unique symbol;

// Every id is text while the app runs. TypeScript also remembers what it is the id of,
// so passing a post's id where a workspace's id belongs is an error before we run anything.
export type Id<Kind extends string> = string & { readonly [kind]: Kind };

export type WorkspaceId = Id<"workspace">;
export type PersonId = Id<"person">;
export type SocialAccountId = Id<"social-account">;
export type MediaAssetId = Id<"media-asset">;
export type PostId = Id<"post">;
export type PostVariantId = Id<"post-variant">;
export type SuggestionId = Id<"suggestion">;
export type JobId = Id<"job">;
