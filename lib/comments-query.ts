import Comment, { type CommentTargetType } from "../models/Comment";
import User from "../models/User";
import Vote from "../models/Vote";
import type { SerializedComment } from "../components/comments/CommentThread.client";

export async function loadSerializedComments(params: {
  roadmapId: string;
  targetTypes: CommentTargetType[];
  targetIds?: string[];
  currentUserId: string | null;
}): Promise<
  Array<SerializedComment & { targetType: CommentTargetType; targetId: string }>
> {
  const filter: Record<string, unknown> = {
    roadmapId: params.roadmapId,
    targetType: { $in: params.targetTypes },
  };
  if (params.targetIds && params.targetIds.length > 0) {
    filter.targetId = { $in: params.targetIds };
  }

  const docs = await Comment.find(filter).sort({ createdAt: -1 }).lean();
  if (docs.length === 0) return [];

  const authorIds = Array.from(new Set(docs.map((c) => c.authorId.toString())));
  const commentIds = docs.map((c) => c._id.toString());

  const [authors, userVotes] = await Promise.all([
    User.find({ _id: { $in: authorIds } })
      .select("username")
      .lean(),
    params.currentUserId
      ? Vote.find({
          userId: params.currentUserId,
          targetType: "comment",
          targetId: { $in: commentIds },
        })
          .select("targetId")
          .lean()
      : [],
  ]);

  const authorMap = new Map(
    (authors as Array<{ _id: { toString(): string }; username: string }>).map(
      (a) => [a._id.toString(), a.username]
    )
  );
  const votedSet = new Set(userVotes.map((v) => v.targetId));

  return docs.map((c) => {
    const id = c._id.toString();
    return {
      id,
      targetType: c.targetType,
      targetId: c.targetId,
      parentId: c.parentId ? c.parentId.toString() : null,
      authorId: c.authorId.toString(),
      authorUsername: authorMap.get(c.authorId.toString()) ?? "user",
      body: c.deletedAt ? "" : c.body,
      upvoteCount: c.upvoteCount ?? 0,
      isPinned: Boolean(c.isPinned),
      isDeleted: Boolean(c.deletedAt),
      createdAt: new Date(c.createdAt).toISOString(),
      userVoted: votedSet.has(id),
    };
  });
}
