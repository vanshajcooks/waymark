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
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--wm-ink-muted)]">
          {comments.length} {comments.length === 1 ? "comment" : "comments"}
        </span>

        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSortBy("top")}
            className={`font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase transition ${
              sortBy === "top" ? "wm-btn-primary" : "wm-btn-chrome"
            }`}
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setSortBy("new")}
            className={`font-mono-tech px-2 py-0.5 text-[10px] font-bold uppercase transition ${
              sortBy === "new" ? "wm-btn-primary" : "wm-btn-chrome"
            }`}
          >
            New
          </button>
        </div>
      </div>

      {error && (
        <p className="wm-badge-danger px-3 py-2 text-xs">{error}</p>
      )}

      {/* New Comment Form */}
      {currentUserId ? (
        <form onSubmit={(e) => handlePost(e)} className="space-y-2">
          <textarea
            name="body"
            aria-label="Write a comment"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={compact ? 2 : 3}
            maxLength={2000}
            required
            placeholder="Share a suggestion, question, or feedback..."
            className="wm-input w-full px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !body.trim()}
            className="wm-btn-primary font-mono-tech px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
          >
            {busy ? "Posting..." : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="text-xs text-[var(--wm-ink-muted)]">
          <Link
            href="/login"
            className="font-bold text-[var(--wm-primary-soft-ink)] underline underline-offset-4 hover:opacity-80"
          >
            Sign in
          </Link>{" "}
          to join the discussion.
        </p>
      )}

      {/* Comments List */}
      {sortedTopLevel.length === 0 ? (
        <p className="text-xs text-[var(--wm-ink-muted)]">No comments yet.</p>
      ) : (
        <ul className="space-y-2.5">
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
                className="wm-surface-alt p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <Link
                        href={`/u/${comment.authorUsername}`}
                        className="font-mono-tech font-bold text-[var(--wm-primary-soft-ink)] hover:underline"
                      >
                        @{comment.authorUsername}
                      </Link>
                      <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                        {new Date(comment.createdAt).toLocaleDateString("en-US")}
                      </span>
                      {comment.isPinned && (
                        <span className="wm-badge-accent font-mono-tech px-1.5 py-0.5 text-[9px] font-bold uppercase">
                          Pinned
                        </span>
                      )}
                    </div>

                    {comment.isDeleted ? (
                      <p className="text-xs italic text-[var(--wm-ink-subtle)]">
                        [deleted]
                      </p>
                    ) : (
                      <p className="text-sm text-[var(--wm-ink)] whitespace-pre-wrap break-words">
                        {comment.body}
                      </p>
                    )}

                    {!comment.isDeleted && (
                      <div className="flex items-center gap-3 flex-wrap pt-0.5 text-xs">
                        {currentUserId && (
                          <button
                            type="button"
                            onClick={() =>
                              setReplyingTo(
                                replyingTo === comment.id ? null : comment.id
                              )
                            }
                            className="font-mono-tech text-[11px] font-bold text-[var(--wm-primary-soft-ink)] hover:underline"
                          >
                            Reply
                          </button>
                        )}
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => handlePin(comment.id)}
                            className="font-mono-tech text-[11px] font-bold text-[var(--wm-accent-soft-ink)] hover:underline"
                          >
                            {comment.isPinned ? "Unpin" : "Pin"}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)] hover:text-[var(--wm-danger-ink)] hover:underline"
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
                    className="pl-3 border-l-2 border-[var(--wm-primary)] space-y-2"
                  >
                    <textarea
                      name="replyBody"
                      aria-label="Write a reply"
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={2}
                      maxLength={2000}
                      required
                      placeholder={`Reply to @${comment.authorUsername}...`}
                      className="wm-input w-full px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={busy || !replyBody.trim()}
                        className="wm-btn-primary font-mono-tech px-2.5 py-1 text-[10px] font-bold uppercase disabled:opacity-50"
                      >
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyBody("");
                        }}
                        className="wm-btn-chrome font-mono-tech px-2 py-1 text-[10px] uppercase"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {/* Replies (1 level) */}
                {replies.length > 0 && (
                  <ul className="pl-3.5 border-l-2 border-[var(--wm-border-soft)] space-y-2">
                    {replies.map((reply) => {
                      const canDeleteReply =
                        Boolean(currentUserId) &&
                        (currentUserId === reply.authorId || canModerate);
                      return (
                        <li
                          key={reply.id}
                          className="wm-surface-flat flex items-start justify-between gap-3 p-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <Link
                                href={`/u/${reply.authorUsername}`}
                                className="font-mono-tech font-bold text-[var(--wm-primary-soft-ink)] hover:underline"
                              >
                                @{reply.authorUsername}
                              </Link>
                              <span className="font-mono-tech text-[10px] text-[var(--wm-ink-muted)]">
                                {new Date(reply.createdAt).toLocaleDateString(
                                  "en-US"
                                )}
                              </span>
                            </div>

                            {reply.isDeleted ? (
                              <p className="text-xs italic text-[var(--wm-ink-subtle)]">
                                [deleted]
                              </p>
                            ) : (
                              <p className="text-xs sm:text-sm text-[var(--wm-ink)] whitespace-pre-wrap break-words">
                                {reply.body}
                              </p>
                            )}

                            {!reply.isDeleted && (
                              <div className="flex items-center gap-3 text-[11px]">
                                {canDeleteReply && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(reply.id)}
                                    className="font-mono-tech text-[11px] text-[var(--wm-ink-muted)] hover:text-[var(--wm-danger-ink)] hover:underline"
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
