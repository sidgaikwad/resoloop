import { realClock } from "@resoloop/core/clock";
import type {
  MediaAssetId,
  PersonId,
  PostId,
  PostVariantId,
  SocialAccountId,
  SuggestionId,
  WorkspaceId,
} from "@resoloop/core/ids";
import { readSettings } from "@resoloop/env";
import { eq } from "drizzle-orm";
import { connectToDatabase, type Database } from "./client.ts";
import { ONE_DAY, pretendPosts } from "./pretend.ts";
import { mediaAssets } from "./schema/media-assets.ts";
import { memberships } from "./schema/memberships.ts";
import { metricDayReports } from "./schema/metric-day-reports.ts";
import { metricSnapshots } from "./schema/metric-snapshots.ts";
import { people } from "./schema/people.ts";
import { postVariants } from "./schema/post-variants.ts";
import { posts } from "./schema/posts.ts";
import { socialAccounts } from "./schema/social-accounts.ts";
import { suggestionEvidence } from "./schema/suggestion-evidence.ts";
import { suggestions } from "./schema/suggestions.ts";
import { workspaces } from "./schema/workspaces.ts";

// Always the same ids, so running this twice does not make a second one of anything.
const DEMO_STUDIO = "01900000-0000-7000-8000-000000000001" as WorkspaceId;
const BENS_OWN = "01900000-0000-7000-8000-000000000002" as WorkspaceId;
const ANA = "01900000-0000-7000-8000-000000000011" as PersonId;
const BEN = "01900000-0000-7000-8000-000000000012" as PersonId;
const CARLA = "01900000-0000-7000-8000-000000000013" as PersonId;
const INSTAGRAM = "01900000-0000-7000-8000-000000000021" as SocialAccountId;
const YOUTUBE = "01900000-0000-7000-8000-000000000022" as SocialAccountId;
const X = "01900000-0000-7000-8000-000000000023" as SocialAccountId;
const VIDEO = "01900000-0000-7000-8000-000000000031" as MediaAssetId;
const PICTURE = "01900000-0000-7000-8000-000000000032" as MediaAssetId;
const BROKEN = "01900000-0000-7000-8000-000000000033" as MediaAssetId;
const LAUNCH = "01900000-0000-7000-8000-000000009000" as PostId;
const AFTER_LAUNCH = "01900000-0000-7000-8000-000000009001" as PostId;
const OLD_VIDEO = "01900000-0000-7000-8000-000000009002" as PostId;
const OLD_VIDEO_ON_YOUTUBE =
  "01900000-0000-7000-8000-000000009012" as PostVariantId;
const SAID_YES = "01900000-0000-7000-8000-000000000041" as SuggestionId;
const SAID_NO = "01900000-0000-7000-8000-000000000042" as SuggestionId;
const NOT_ANSWERED = "01900000-0000-7000-8000-000000000043" as SuggestionId;

// The variant of one of the 90 daily posts. The first one is number 1.
function dailyVariant(number: number) {
  const twoDigits = String(number).padStart(2, "0");
  return `01900000-0000-7000-8000-0000000020${twoDigits}` as PostVariantId;
}

// Pretend data, so every screen has something to show.
export async function seedDatabase(db: Database, today: Date) {
  await db
    .insert(workspaces)
    .values([
      { id: DEMO_STUDIO, name: "Demo Studio" },
      { id: BENS_OWN, name: "Ben's own" },
    ])
    .onConflictDoNothing();

  await db
    .insert(people)
    .values([
      { id: ANA, name: "Ana" },
      { id: BEN, name: "Ben" },
      { id: CARLA, name: "Carla" },
    ])
    .onConflictDoNothing();

  // Ben is in both, with another role in each.
  await db
    .insert(memberships)
    .values([
      { workspaceId: DEMO_STUDIO, personId: ANA, role: "owner" },
      { workspaceId: DEMO_STUDIO, personId: BEN, role: "editor" },
      { workspaceId: DEMO_STUDIO, personId: CARLA, role: "viewer" },
      { workspaceId: BENS_OWN, personId: BEN, role: "owner" },
    ])
    .onConflictDoNothing();

  // The accounts do not exist, so nothing can be posted there. One needs to connect again, so
  // we see how that looks.
  const demo = { workspaceId: DEMO_STUDIO, handle: "demo.studio", scopes: [] };
  await db
    .insert(socialAccounts)
    .values([
      {
        ...demo,
        id: INSTAGRAM,
        platform: "instagram",
        platformUserId: "pretend-instagram",
      },
      {
        ...demo,
        id: YOUTUBE,
        platform: "youtube",
        platformUserId: "pretend-youtube",
      },
      {
        ...demo,
        id: X,
        platform: "x",
        platformUserId: "pretend-x",
        status: "needs_reconnect",
      },
    ])
    .onConflictDoNothing();

  // Only the rows. There are no such files in the storage. The last one stopped halfway, so we
  // know nothing about it yet.
  await db
    .insert(mediaAssets)
    .values([
      {
        id: VIDEO,
        workspaceId: DEMO_STUDIO,
        kind: "video",
        storageKey: `${DEMO_STUDIO}/${VIDEO}`,
        status: "ready",
        sizeBytes: 12_000_000,
        width: 1080,
        height: 1920,
        codec: "h264",
        contentHash: "pretend-video",
        durationMs: 45_000,
      },
      {
        id: PICTURE,
        workspaceId: DEMO_STUDIO,
        kind: "image",
        storageKey: `${DEMO_STUDIO}/${PICTURE}`,
        status: "ready",
        sizeBytes: 400_000,
        width: 1080,
        height: 1350,
        codec: "jpeg",
        contentHash: "pretend-picture",
      },
      {
        id: BROKEN,
        workspaceId: DEMO_STUDIO,
        kind: "video",
        storageKey: `${DEMO_STUDIO}/${BROKEN}`,
        status: "uploading",
      },
    ])
    .onConflictDoNothing();

  // Tomorrow, the posts from today are still here with their old dates. The counts have to fit
  // those. With new dates, all of them would be added a second time.
  const [first] = await db
    .select({ postedAt: postVariants.postedAt })
    .from(postVariants)
    .where(eq(postVariants.id, dailyVariant(1)));
  const lastDay = first?.postedAt
    ? new Date(first.postedAt.getTime() + 90 * ONE_DAY)
    : today;

  // One post a day on Instagram, for 90 days. Nobody wrote real texts for them.
  const daily = pretendPosts(lastDay).map(({ postedAt, views }, i) => {
    const number = String(i + 1).padStart(2, "0");
    return {
      postId: `01900000-0000-7000-8000-0000000010${number}` as PostId,
      variantId: dailyVariant(i + 1),
      name: `Pretend post ${i + 1}`,
      platformPostId: `pretend-${i + 1}`,
      postedAt,
      views,
    };
  });
  await db
    .insert(posts)
    .values(
      daily.map(({ postId, name, postedAt }) => ({
        id: postId,
        workspaceId: DEMO_STUDIO,
        idea: name,
        createdAt: postedAt,
      })),
    )
    .onConflictDoNothing();
  await db
    .insert(postVariants)
    .values(
      daily.map(({ postId, variantId, name, platformPostId, postedAt }) => ({
        id: variantId,
        workspaceId: DEMO_STUDIO,
        postId,
        socialAccountId: INSTAGRAM,
        caption: name,
        status: "posted" as const,
        platformPostId,
        postedAt,
        createdAt: postedAt,
      })),
    )
    .onConflictDoNothing();

  // Their views, counted once a day. 4,095 rows. We use the UTC day for all of them.
  await db
    .insert(metricSnapshots)
    .values(
      daily.flatMap(({ variantId, postedAt, views }) =>
        views.map((value, day) => {
          const measuredAt = new Date(postedAt.getTime() + (day + 1) * ONE_DAY);
          return {
            workspaceId: DEMO_STUDIO,
            postVariantId: variantId,
            metric: "views" as const,
            value,
            measuredAt,
            platformDay: measuredAt.toISOString().slice(0, 10),
          };
        }),
      ),
    )
    .onConflictDoNothing();

  // A video on YouTube, from the same day as the first post. Here we get no totals. YouTube tells us what each
  // day brought, three days later. The third day was too low at first, and was corrected after two more days.
  const day = (number: number) =>
    new Date(lastDay.getTime() + (number - 90) * ONE_DAY);
  await db
    .insert(posts)
    .values({
      id: OLD_VIDEO,
      workspaceId: DEMO_STUDIO,
      idea: "Pretend video",
      createdAt: day(0),
    })
    .onConflictDoNothing();
  await db
    .insert(postVariants)
    .values({
      id: OLD_VIDEO_ON_YOUTUBE,
      workspaceId: DEMO_STUDIO,
      postId: OLD_VIDEO,
      socialAccountId: YOUTUBE,
      title: "Pretend video",
      caption: "Pretend video",
      status: "posted",
      platformPostId: "pretend-video",
      postedAt: day(0),
      createdAt: day(0),
    })
    .onConflictDoNothing();
  await db
    .insert(metricDayReports)
    .values(
      [
        { about: 2, value: 1166, asked: 5 },
        { about: 3, value: 650, asked: 6 },
        { about: 4, value: 420, asked: 7 },
        { about: 3, value: 699, asked: 8 },
      ].map(({ about, value, asked }) => ({
        workspaceId: DEMO_STUDIO,
        postVariantId: OLD_VIDEO_ON_YOUTUBE,
        metric: "views" as const,
        platformDay: day(about).toISOString().slice(0, 10),
        value,
        measuredAt: day(asked),
      })),
    )
    .onConflictDoNothing();

  // One idea on all three platforms. X failed, because that account has to connect again.
  await db
    .insert(posts)
    .values({
      id: LAUNCH,
      workspaceId: DEMO_STUDIO,
      idea: "We launched our app today",
    })
    .onConflictDoNothing();
  const launch = { workspaceId: DEMO_STUDIO, postId: LAUNCH };
  await db
    .insert(postVariants)
    .values([
      {
        ...launch,
        socialAccountId: INSTAGRAM,
        mediaAssetId: VIDEO,
        caption: "Our app is live! Here is a 45-second look at it.",
        status: "posted",
        platformPostId: "pretend-launch",
        postedAt: today,
      },
      {
        ...launch,
        socialAccountId: YOUTUBE,
        mediaAssetId: VIDEO,
        title: "We launched our app",
        caption: "The full story: why we built it, and what comes next.",
        status: "posted",
        platformPostId: "pretend-launch",
        postedAt: today,
      },
      {
        ...launch,
        socialAccountId: X,
        caption: "Our app is live.",
        status: "failed",
      },
    ])
    .onConflictDoNothing();

  // Three suggestions, as if we made them right after the last count. Nothing makes real ones yet.
  // For the first one, we act as if the posts 1 and 90 were about the launch.
  //
  // One transaction, because Postgres refuses a suggestion that has no evidence when it ends.
  const made = { workspaceId: DEMO_STUDIO, createdAt: lastDay };
  await db.transaction(async (tx) => {
    await tx
      .insert(suggestions)
      .values([
        {
          ...made,
          id: SAID_YES,
          socialAccountId: INSTAGRAM,
          idea: "Post about your launch again",
          reason: "Your launch posts do better than your normal ones.",
          confidence: "medium",
          status: "accepted",
          answeredAt: today,
        },
        {
          ...made,
          id: SAID_NO,
          socialAccountId: YOUTUBE,
          idea: "Make a longer video about post 17",
          reason: "It has more views than all your other posts.",
          confidence: "low",
          status: "rejected",
          rejectReason: "No time this week.",
          answeredAt: today,
        },
        {
          ...made,
          id: NOT_ANSWERED,
          socialAccountId: INSTAGRAM,
          idea: "Make a second part of post 12",
          reason: "It is your second best post.",
          confidence: "low",
        },
      ])
      .onConflictDoNothing();

    const basedOn = (suggestionId: SuggestionId, post: number) => ({
      workspaceId: DEMO_STUDIO,
      suggestionId,
      postVariantId: dailyVariant(post),
    });
    await tx
      .insert(suggestionEvidence)
      .values([
        basedOn(SAID_YES, 1),
        basedOn(SAID_YES, 90),
        basedOn(SAID_NO, 17),
        basedOn(NOT_ANSWERED, 12),
      ])
      .onConflictDoNothing();
  });

  // Ana said yes to the first one, and made it hers with other words. It is still a draft.
  await db
    .insert(posts)
    .values({
      id: AFTER_LAUNCH,
      workspaceId: DEMO_STUDIO,
      suggestionId: SAID_YES,
      idea: "Our launch, one week later",
    })
    .onConflictDoNothing();
  await db
    .insert(postVariants)
    .values({
      workspaceId: DEMO_STUDIO,
      postId: AFTER_LAUNCH,
      socialAccountId: INSTAGRAM,
      caption: "One week ago we launched our app. Here is what happened.",
    })
    .onConflictDoNothing();
}

// Only when you run this file yourself: pnpm db:seed
if (import.meta.main) {
  const url = readSettings().DATABASE_URL;

  // Pretend data must never reach real customers.
  if (new URL(url).hostname !== "localhost") {
    throw new Error("Pretend data is only for a database on this computer.");
  }

  const { db, close } = connectToDatabase(url);
  try {
    await seedDatabase(db, realClock.now());
  } finally {
    await close();
  }
  console.log("Added the pretend data.");
}
