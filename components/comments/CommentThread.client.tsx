"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createComment,
  softDeleteComment,
  togglePinComment,
} from "../../actions/comments";
import type { CommentTargetType } from "../../models/Comment";
import UpvoteButton from "../votes/UpvoteButton.client";
import ReportButton from "../reports/ReportButton.client";

export interface SerializedComment {
  id: string;
  parentId: string | null;
  authorId: string;
  authorUsername: string;
  body: string;
  upvoteCount: number;
  isPinned: boolean;
  isDeleted: boolean;
  createdAt: string;
  userVoted: boolean;
}

interface CommentThreadProps {
  roadmapId: string;
  roadmapSlug: string;
  targetType: CommentTargetType;
  targetId: string;
  comments: SerializedComment[];
  currentUserId: string | null;
  canModerate: boolean;
  compact?: boolean;
}

export default function CommentThread({
  roadmapId,
  roadmapSlug,
  targetType,
  targetId,
  comments,
  currentUserId,
  canModerate,
  compact = false,
}: CommentThreadProps) {
  const router = useRouter();
  const [sortBy, setSortBy] = useState<"top" | "new">("top");
  const [body, setBody] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const topLevel = comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, SerializedComment[]>();
  for (const c of comments) {
    if (c.parentId) {
      const list = repliesByParent.get(c.parentId) ?? [];
      list.push(c);
      repliesByParent.set(c.parentId, list);
    }
  }

  const sortedTopLevel = [...topLevel].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    if (sortBy === "top") {
      if (b.upvoteCount !== a.upvoteCount) return b.upvoteCount - a.upvoteCount;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  async function handlePost(e: React.FormEvent, parentId?: string) {
    e.preventDefault();
    setError(null);
    setBusy(true);

    const fd = new FormData();
    fd.set("roadmapId", roadmapId);
    fd.set("targetType", targetType);
    fd.set("targetId", targetId);
    fd.set("body", parentId ? replyBody : body);
    if (parentId) fd.set("parentId", parentId);

    const res = await createComment(fd);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Failed to post comment");
      return;
    }

    if (parentId) {
      setReplyBody("");
      setReplyingTo(null);
    } else {
      setBody("");
    }
    router.refresh();
  }

  async function handlePin(commentId: string) {
    setError(null);
    const fd = new FormData();
    fd.set("commentId", commentId);
    const res = await togglePinComment(fd);
    if (!res.ok) {
      setError(res.error ?? "Failed to pin comment");
      return;
    }
    router.refresh();
  }

  async function handleDelete(commentId: string) {
    setError(null);
    const fd = new FormData();
    fd.set("commentId", commentId);
    const res = await softDeleteComment(fd);
    if (!res.ok) {
      setError(res.error ?? "Failed to delete comment");
      return;
    }
    router.refresh();
  }

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="text-xs text-neutral-400">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSortBy("top")}
            className={`rounded border px-2 py-0.5 transition ${
              sortBy === "top"
                ? "border-neutral-600 bg-neutral-800 text-neutral-100"
                : "border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setSortBy("new")}
            className={`rounded border px-2 py-0.5 transition ${
              sortBy === "new"
                ? "border-neutral-600 bg-neutral-800 text-neutral-100"
                : "border-neutral-800 text-neutral-400 hover:text-neutral-200"
            }`}
          >
            New
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {/* New Comment Form */}
      {currentUserId ? (
        <form onSubmit={(e) => handlePost(e)} className="space-y-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={compact ? 2 : 3}
            maxLength={2000}
            required
            placeholder="Share a suggestion, question, or feedback..."
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-neutral-600"
          />
          <button
            type="submit"
            disabled={busy || !body.trim()}
            className="rounded-md bg-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-50"
          >
            {busy ? "Posting..." : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="text-xs text-neutral-500">
          <Link
            href="/login"
            className="text-neutral-300 underline underline-offset-4 hover:text-white"
          >
            Sign in
          </Link>{" "}
          to join the discussion.
        </p>
      )}

      {/* Comments List */}
      {sortedTopLevel.length === 0 ? (
        <p className="text-xs text-neutral-500">No comments yet.</p>
      ) : (
        <ul className="space-y-3">
          {sortedTopLevel.map((comment) => {
            const replies = (repliesByParent.get(comment.id) ?? []).sort(
              (a, b) =>
                new Date(a.createdAt).getTime() -
                new Date(b.createdAt).getTime()
            );
            const canDelete =
              Boolean(currentUserId) &&
              (currentUserId === comment.authorId || canModerate);

            return (
              <li
                key={comment.id}
                className="rounded-lg border border-neutral-800 bg-neutral-950/60 p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <Link
                        href={`/u/${comment.authorUsername}`}
                        className="font-medium text-neutral-200 hover:underline"
                      >
                        @{comment.authorUsername}
                      </Link>
                      <span className="text-neutral-500">
                        {new Date(comment.createdAt).toLocaleDateString("en-US")}
                      </span>
                      {comment.isPinned && (
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                          Pinned
                        </span>
                      )}
                    </div>

                    {comment.isDeleted ? (
                      <p className="text-xs italic text-neutral-500">
                        [deleted]
                      </p>
                    ) : (
                      <p className="text-sm text-neutral-200 whitespace-pre-wrap break-words">
                        {comment.body}
                      </p>
                    )}

                    {!comment.isDeleted && (
                      <div className="flex items-center gap-3 flex-wrap pt-1 text-xs">
                        {currentUserId && (
                          <button
                            type="button"
                            onClick={() =>
                              setReplyingTo(
                                replyingTo === comment.id ? null : comment.id
                              )
                            }
                            className="text-neutral-400 hover:text-neutral-200 transition"
                          >
                            Reply
                          </button>
                        )}
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => handlePin(comment.id)}
                            className="text-neutral-400 hover:text-emerald-300 transition"
                          >
                            {comment.isPinned ? "Unpin" : "Pin"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            className="text-neutral-500 hover:text-red-400 transition"
                          >
                            Delete
                          </button>
                        )}
                        {currentUserId && currentUserId !== comment.authorId && (
                          <ReportButton
                            targetType="comment"
                            targetId={comment.id}
                            canReport={Boolean(currentUserId)}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {!comment.isDeleted && (
                    <UpvoteButton
                      targetType="comment"
                      targetId={comment.id}
                      initialCount={comment.upvoteCount}
                      initialVoted={comment.userVoted}
                      canVote={Boolean(currentUserId)}
                      revalidateSlug={roadmapSlug}
                      label="Upvote comment"
                    />
                  )}
                </div>

                {/* Reply Form (1 level only) */}
                {replyingTo === comment.id && currentUserId && (
                  <form
                    onSubmit={(e) => handlePost(e, comment.id)}
                    className="pl-4 border-l border-neutral-800 space-y-2"
                  >
                    <textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={2}
                      maxLength={2000}
                      required
                      placeholder={`Reply to @${comment.authorUsername}...`}
                      className="w-full rounded border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-100"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={busy || !replyBody.trim()}
                        className="rounded bg-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-900 hover:bg-white transition disabled:opacity-50"
                      >
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyBody("");
                        }}
                        className="text-xs text-neutral-400 hover:text-neutral-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Replies (1 level) */}
                {replies.length > 0 && (
                  <ul className="pl-4 border-l border-neutral-800 space-y-2.5">
                    {replies.map((reply) => {
                      const canDeleteReply =
                        Boolean(currentUserId) &&
                        (currentUserId === reply.authorId || canModerate);
                      return (
                        <li
                          key={reply.id}
                          className="flex items-start justify-between gap-3 pt-1"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <Link
                                href={`/u/${reply.authorUsername}`}
                                className="font-medium text-neutral-200 hover:underline"
                              >
                                @{reply.authorUsername}
                              </Link>
                              <span className="text-neutral-500">
                                {new Date(reply.createdAt).toLocaleDateString(
                                  "en-US"
                                )}
                              </span>
                            </div>

                            {reply.isDeleted ? (
                              <p className="text-xs italic text-neutral-500">
                                [deleted]
                              </p>
                            ) : (
                              <p className="text-xs sm:text-sm text-neutral-300 whitespace-pre-wrap break-words">
                                {reply.body}
                              </p>
                            )}

                            {!reply.isDeleted && (
                              <div className="flex items-center gap-3 text-[11px]">
                                {canDeleteReply && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(reply.id)}
                                    className="text-neutral-500 hover:text-red-400 transition"
                                  >
                                    Delete
                                  </button>
                                )}
                                {currentUserId &&
                                  currentUserId !== reply.authorId && (
                                    <ReportButton
                                      targetType="comment"
                                      targetId={reply.id}
                                      canReport={Boolean(currentUserId)}
                                    />
                                  )}
                              </div>
                            )}
                          </div>

                          {!reply.isDeleted && (
                            <UpvoteButton
                              targetType="comment"
                              targetId={reply.id}
                              initialCount={reply.upvoteCount}
                              initialVoted={reply.userVoted}
                              canVote={Boolean(currentUserId)}
                              revalidateSlug={roadmapSlug}
                              label="Upvote reply"
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
