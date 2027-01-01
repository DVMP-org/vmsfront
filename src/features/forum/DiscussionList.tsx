"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Flag,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { ForumStatus } from "./ForumStatus";
import { field, surface, age, ErrorText, Pagination } from "./ForumPrimitives";
import { Reports } from "./Reports";
import type { Shared } from "./types";
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
export function DiscussionList({
  api,
  context,
  queryKey,
  basePath,
  initialCategory,
  refresh,
}: Shared & { initialCategory?: string }) {
  const router = useRouter();
  const queryConfig = useMemo(
    () => ({
      category: { defaultValue: initialCategory ?? "" },
      search: { defaultValue: "" },
      sort: { defaultValue: "latest" },
      unread: { defaultValue: false },
      page: { defaultValue: 1 },
    }),
    [initialCategory],
  );
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: queryConfig,
    skipInitialSync: true,
  });
  const [category, setCategory] = useState(
    () => initializeFromUrl("category") || initialCategory || "",
  );
  const [search, setSearch] = useState(() => initializeFromUrl("search") || "");
  const [input, setInput] = useState(() => initializeFromUrl("search") || "");
  const [sort, setSort] = useState(() => initializeFromUrl("sort") || "latest");
  const [unread, setUnread] = useState(
    () => initializeFromUrl("unread") === true,
  );
  const [page, setPage] = useState(() => initializeFromUrl("page"));
  const [reports, setReports] = useState(false);
  const [dialog, setDialog] = useState<"topic" | "category" | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [draftCategory, setDraftCategory] = useState("");
  useEffect(() => {
    syncToUrl({ category, search, sort, unread, page });
  }, [category, page, search, sort, syncToUrl, unread]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [input]);
  const topics = useQuery({
    queryKey: [...queryKey, "topics", category, search, sort, unread, page],
    queryFn: () =>
      api.topics({
        page,
        page_size: 20,
        ...(category ? { category_id: category } : {}),
        ...(search ? { search } : {}),
        sort,
        unread,
      }),
    enabled: !reports,
    retry: false,
  });
  const create = useMutation({
    mutationFn: async () =>
      dialog === "category"
        ? api.createCategory({ name: title, description: body })
        : api.createTopic({ title, content: body, category_id: draftCategory }),
    onSuccess: async (result) => {
      const wasTopic = dialog === "topic";
      await refresh();
      setDialog(null);
      setTitle("");
      setBody("");
      if (wasTopic) router.push(`${basePath}/topic/${result.id}`);
      else toast.success("Category created");
    },
  });
  const createError = create.isError ? parseApiError(create.error) : null;
  const createControlIds: Record<string, string> =
    dialog === "category"
      ? {
          name: "forum-create-title",
          description: "forum-create-body",
        }
      : {
          title: "forum-create-title",
          content: "forum-create-body",
          category_id: "forum-create-category",
        };
  const mappedCreateError = createError
    ? mapApiFieldErrors(createError.fieldErrors, createControlIds)
    : { errors: {}, hasUnmappedErrors: false };
  const createFieldErrors = mappedCreateError.errors;
  const createAlert =
    createError &&
    (mappedCreateError.hasUnmappedErrors ||
      !Object.keys(createFieldErrors).length)
      ? createError.message
      : null;
  const changeCategory = (id: string) => {
    setCategory(id);
    setPage(1);
    setReports(false);
  };
  const open = (type: "topic" | "category") => {
    create.reset();
    setTitle("");
    setBody("");
    setDraftCategory(category || context.categories[0]?.id || "");
    setDialog(type);
  };
  return (
    <>
      <PageHeader
        eyebrow={`${context.site_name} / Community`}
        title="Community forum"
        description="A shared space to ask questions, exchange ideas and keep your Site connected."
        primaryAction={
          <Button
            className="gap-2"
            onClick={() => open("topic")}
            disabled={!context.categories.length}
          >
            <Plus className="h-4 w-4" />
            Start a discussion
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <section className={cn(surface, "p-4")}>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
              Conversations
            </h2>
            <button
              className={cn(
                "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm",
                !category &&
                  !reports &&
                  "bg-[var(--vms-surface-subtle)] font-semibold",
              )}
              onClick={() => changeCategory("")}
            >
              <span>All discussions</span>
              <span className="tabular-nums text-[var(--vms-ink-muted)]">
                {context.categories.reduce(
                  (sum, item) => sum + item.topic_count,
                  0,
                )}
              </span>
            </button>
            <div className="hidden lg:block">
              {context.categories.map((item) => (
                <button
                  key={item.id}
                  onClick={() => changeCategory(item.id)}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm hover:bg-[var(--vms-surface-subtle)]",
                    category === item.id &&
                      !reports &&
                      "font-semibold text-[var(--vms-accent)]",
                  )}
                >
                  <span className="break-words">{item.name}</span>
                  <span className="tabular-nums text-[var(--vms-ink-muted)]">
                    {item.topic_count}
                  </span>
                </button>
              ))}
            </div>
            <label className="mt-2 block lg:hidden">
              <span className="sr-only">Category</span>
              <select
                aria-label="Category"
                className={field}
                value={category}
                onChange={(e) => changeCategory(e.target.value)}
              >
                <option value="">All categories</option>
                {context.categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {context.can_manage_categories && (
              <Button
                variant="ghost"
                className="mt-2 w-full justify-start gap-2"
                onClick={() => open("category")}
              >
                <Plus className="h-4 w-4" />
                New category
              </Button>
            )}
            {context.can_review_reports && (
              <Button
                variant={reports ? "outline" : "ghost"}
                className="mt-2 w-full justify-start gap-2"
                onClick={() => {
                  setReports(true);
                  setPage(1);
                }}
              >
                <Flag className="h-4 w-4" />
                Reported posts
              </Button>
            )}
          </section>
          <section className="hidden px-1 text-sm text-[var(--vms-ink-muted)] lg:block">
            <ShieldCheck className="mb-3 h-5 w-5" />
            <h2 className="font-semibold text-[var(--vms-ink)]">
              Make room for everyone
            </h2>
            <p className="mt-2 leading-6">
              Be respectful. Keep personal information private. Report
              contributions that need a moderator’s attention.
            </p>
            <p className="mt-3 text-xs">
              Shared with eligible Parties and administrators in{" "}
              {context.site_name}.
            </p>
          </section>
        </aside>
        {reports ? (
          <Reports
            api={api}
            context={context}
            queryKey={queryKey}
            basePath={basePath}
            refresh={refresh}
          />
        ) : (
          <section
            className={cn(surface, "min-w-0 overflow-hidden")}
            aria-label="Discussions"
          >
            <div className="flex flex-wrap gap-3 border-b border-[var(--vms-line)] p-4">
              <label className="relative min-w-0 flex-1 basis-48">
                <span className="sr-only">Search discussions</span>
                <Search className="absolute left-3 top-3.5 h-4 w-4 text-[var(--vms-ink-muted)]" />
                <input
                  className={cn(field, "pl-9")}
                  placeholder="Search discussions…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              </label>
              <select
                aria-label="Sort discussions"
                className={cn(field, "w-auto")}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
              >
                <option value="latest">Latest activity</option>
                <option value="newest">Newest discussions</option>
                <option value="active">Most replies</option>
              </select>
              <Button
                variant={unread ? "primary" : "outline"}
                aria-pressed={unread}
                onClick={() => {
                  setUnread(!unread);
                  setPage(1);
                }}
              >
                Unread
              </Button>
            </div>
            {category && (
              <div className="border-b border-[var(--vms-line)] px-5 py-3 text-sm">
                <h2 className="font-semibold">
                  {context.categories.find((c) => c.id === category)?.name}
                </h2>
                <p className="mt-1 text-[var(--vms-ink-muted)]">
                  {
                    context.categories.find((c) => c.id === category)
                      ?.description
                  }
                </p>
              </div>
            )}
            {topics.isPending ? (
              <div className="p-5">
                <ForumStatus loading />
              </div>
            ) : topics.isError ? (
              <div className="p-5">
                <ForumStatus
                  error={topics.error}
                  retry={() => topics.refetch()}
                />
              </div>
            ) : !topics.data?.items.length ? (
              <div className="px-5 py-16 text-center">
                <MessageSquare className="mx-auto mb-4 h-8 w-8 text-[var(--vms-ink-muted)]" />
                <h2 className="text-lg font-semibold">
                  {!context.categories.length
                    ? "Your community starts here"
                    : search || input || unread || category
                      ? "No discussions match this view"
                      : "Be the first to start a conversation"}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--vms-ink-muted)]">
                  {!context.categories.length
                    ? context.can_manage_categories
                      ? "Create a category, then invite your community into the conversation."
                      : "A Site moderator needs to create the first category."
                    : "Ask a question, share an idea or start something useful together."}
                </p>
                {context.categories.length > 0 && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {search || input || unread || category ? (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setInput("");
                          setSearch("");
                          setUnread(false);
                          changeCategory("");
                        }}
                      >
                        Clear search and filters
                      </Button>
                    ) : null}
                    {!search && !input && !unread && !category ? (
                      <Button onClick={() => open("topic")}>
                        Start a discussion
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--vms-line)]">
                {topics.data.items.map((topic) => (
                  <li key={topic.id}>
                    <Link
                      className="group flex min-w-0 gap-3 px-4 py-5 transition-colors hover:bg-[var(--vms-surface-subtle)] sm:px-5"
                      href={`${basePath}/topic/${topic.id}`}
                    >
                      <span
                        className="mt-1 hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-subtle)] text-sm font-semibold sm:flex"
                        aria-hidden="true"
                      >
                        {topic.author_name?.charAt(0) || "M"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[var(--vms-ink-muted)]">
                            {topic.category_name}
                          </span>
                          {topic.is_pinned && (
                            <Badge variant="neutral">
                              <Pin className="mr-1 h-3 w-3" />
                              Pinned
                            </Badge>
                          )}
                          {topic.is_locked && (
                            <Badge variant="neutral">
                              <Lock className="mr-1 h-3 w-3" />
                              Locked
                            </Badge>
                          )}
                          {topic.is_unread && (
                            <span className="text-xs font-medium text-[var(--vms-accent)]">
                              Unread
                            </span>
                          )}
                        </div>
                        <h2 className="break-words text-base font-semibold group-hover:underline">
                          {topic.title}
                        </h2>
                        <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-[var(--vms-ink-muted)]">
                          <span>{topic.author_name || "Community member"}</span>
                          <span>·</span>
                          <time dateTime={topic.last_post_at}>
                            {age(topic.last_post_at)}
                          </time>
                          <span className="sm:hidden">
                            · {Math.max(0, topic.posts_count - 1)} replies
                          </span>
                        </p>
                      </div>
                      <div className="hidden shrink-0 items-center gap-2 self-center text-sm text-[var(--vms-ink-muted)] sm:flex">
                        <MessageSquare className="h-4 w-4" />
                        <span className="tabular-nums">
                          {Math.max(0, topic.posts_count - 1)}
                        </span>
                        <span className="sr-only">replies</span>
                        <ArrowUpRight className="ml-4 h-4 w-4" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {topics.data && (
              <Pagination
                page={page}
                total={topics.data.total}
                onChange={setPage}
              />
            )}
          </section>
        )}
      </div>
      <Modal
        isOpen={!!dialog}
        onClose={() => {
          if (!create.isPending) setDialog(null);
        }}
        title={dialog === "category" ? "New category" : "Start a discussion"}
        description={`Shared with the community in ${context.site_name}.`}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (create.isError) create.reset();
            create.mutate();
          }}
        >
          {dialog === "topic" && (
            <Field
              id="forum-create-category"
              label="Category"
              required
              error={createFieldErrors["forum-create-category"]}
            >
              {(control) => (
                <select
                  {...control}
                  required
                  className={fieldControlClassName}
                  value={draftCategory}
                  onChange={(e) => {
                    setDraftCategory(e.target.value);
                    if (create.isError) create.reset();
                  }}
                >
                  {context.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          <Input
            id="forum-create-title"
            label={
              dialog === "category" ? "Category name" : "Discussion title"
            }
            required
            minLength={dialog === "category" ? 2 : 3}
            maxLength={dialog === "category" ? 100 : 256}
            value={title}
            error={createFieldErrors["forum-create-title"]}
            onChange={(e) => {
              setTitle(e.target.value);
              if (create.isError) create.reset();
            }}
          />
          <Field
            id="forum-create-body"
            label={
              dialog === "category"
                ? "Description (optional)"
                : "Your message"
            }
            required={dialog === "topic"}
            error={createFieldErrors["forum-create-body"]}
          >
            {(control) => (
              <textarea
                {...control}
                className={fieldControlClassName}
                rows={dialog === "category" ? 3 : 7}
                required={dialog === "topic"}
                maxLength={dialog === "category" ? 256 : 20000}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (create.isError) create.reset();
                }}
              />
            )}
          </Field>
          {createAlert ? <ErrorText error={create.error} /> : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={create.isPending}
              onClick={() => setDialog(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                create.isPending ||
                !title.trim() ||
                (dialog === "topic" && (!body.trim() || !draftCategory))
              }
            >
              {create.isPending
                ? "Saving…"
                : dialog === "category"
                  ? "Create category"
                  : "Publish discussion"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
