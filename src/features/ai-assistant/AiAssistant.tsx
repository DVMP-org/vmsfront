"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import type { AssistantAvailability, ChatResult } from "./api";
import { assistantUnavailableCopy, assistantUsageCopy } from "./copy";
import { useAssistantAvailability, useAssistantChat } from "./queries";

type Message = {
  role: "user" | "assistant";
  text: string;
  result?: ChatResult;
};

export function AiAssistant({
  layout = "page",
  onClose,
  hideHeader = false,
  placeId,
  availability: providedAvailability,
}: {
  layout?: "page" | "panel";
  onClose?: () => void;
  hideHeader?: boolean;
  placeId?: string;
  availability?: AssistantAvailability | null;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [error, setError] = useState<string>();
  const [inputError, setInputError] = useState<string>();
  const availabilityQuery = useAssistantAvailability(!placeId);
  const chat = useAssistantChat(placeId);
  const availability = placeId ? providedAvailability : availabilityQuery.data;
  const availabilityLoading = placeId
    ? providedAvailability === undefined
    : availabilityQuery.isLoading;
  const pending = chat.isPending;
  const available = availability?.available === true;
  const unavailable = availability
    ? availability.available
      ? null
      : assistantUnavailableCopy(availability.reason)
    : !placeId && availabilityQuery.isError
      ? assistantUnavailableCopy(null)
      : null;
  const usageCopy = assistantUsageCopy(availability?.usage);

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || pending || !available) return;
    setMessages((items) => [...items, { role: "user", text: message }]);
    setInput("");
    setError(undefined);
    setInputError(undefined);
    try {
      const result = await chat.mutateAsync({
        conversation_id: conversationId ?? null,
        message,
      });
      setConversationId(result.conversation_id);
      setMessages((items) => [
        ...items,
        { role: "assistant", text: result.answer, result },
      ]);
    } catch (cause) {
      const parsed = parseApiError(cause);
      const fieldErrors = parsed.fieldErrors;
      const messageError = fieldErrors.message;
      const hasUnmappedError = Object.keys(fieldErrors).some(
        (field) => field !== "message",
      );
      setInputError(messageError);
      setError(
        !messageError || hasUnmappedError ? parsed.message : undefined,
      );
      if (!placeId) void availabilityQuery.refetch();
    }
  }

  function reset() {
    setMessages([]);
    setConversationId(undefined);
    setError(undefined);
    setInputError(undefined);
  }

  return (
    <main
      id={layout === "panel" ? "workspace-assistant-panel" : undefined}
      className={
        layout === "panel"
          ? "flex h-full min-h-0 w-full flex-col gap-3"
          : "mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6"
      }
    >
      {!hideHeader && (
        <header className="flex shrink-0 items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              Read only preview
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-950">
              Enfold assistant
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Ask about Enfold workflows or records available in your selected
              Site and permissions.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={reset}
              className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              aria-label="Start a new conversation"
            >
              New chat
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="grid h-11 w-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                aria-label="Close assistant"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>
      )}
      {hideHeader && (
        <div className="flex shrink-0 justify-end">
          <button
            type="button"
            onClick={reset}
            className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            New chat
          </button>
        </div>
      )}

      {unavailable ? (
        <InlineAlert tone="warning" title={unavailable.title}>
          {unavailable.description}
        </InlineAlert>
      ) : null}
      {usageCopy ? (
        <p className="shrink-0 text-xs text-slate-500">{usageCopy}</p>
      ) : null}

      <section
        className={`min-h-0 flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${layout === "page" ? "sm:p-6" : ""}`}
        aria-label="Conversation"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-slate-500">
            {unavailable
              ? unavailable.description
              : "Try “How do invitations work?” or ask about a record in the selected Site."}
          </p>
        )}
        {messages.map((message, index) => (
          <article
            key={`${index}-${message.role}`}
            className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-slate-900 text-white" : "bg-slate-100 text-slate-900"}`}
          >
            <p className="whitespace-pre-wrap">{message.text}</p>
            {message.result && (
              <details className="mt-3 border-t border-slate-300 pt-2 text-xs text-slate-600">
                <summary className="cursor-pointer font-medium">
                  Developer diagnostics
                </summary>
                <p className="mt-2">
                  Model: {message.result.model ?? "not reported"} · tokens:{" "}
                  {message.result.usage?.total_tokens ?? "not reported"} ·
                  latency: {message.result.latency_ms ?? "not reported"} ms
                </p>
                {message.result.trace_id && (
                  <p className="mt-1">Trace ID: {message.result.trace_id}</p>
                )}
                {(message.result.tool_runs ?? []).length > 0 && (
                  <p className="mt-1">
                    Tools:{" "}
                    {(message.result.tool_runs ?? [])
                      .map((run) => `${run.name} (${run.status})`)
                      .join(", ")}
                  </p>
                )}
                {(message.result.sources ?? []).length > 0 && (
                  <p className="mt-1">
                    Sources: {(message.result.sources ?? []).join(", ")}
                  </p>
                )}
              </details>
            )}
          </article>
        ))}
        {pending && (
          <p className="text-sm text-slate-500" role="status">
            Checking authorized sources…
          </p>
        )}
        {availabilityLoading && !availability ? (
          <p className="text-sm text-slate-500" role="status">
            Checking assistant availability…
          </p>
        ) : null}
        {error ? (
          <InlineAlert
            tone="danger"
            title="Assistant request failed"
            onDismiss={() => setError(undefined)}
          >
            {error}
          </InlineAlert>
        ) : null}
      </section>

      <div className="shrink-0 space-y-1">
        <form
          onSubmit={send}
          className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
        >
          <label className="sr-only" htmlFor="assistant-message">
            Message
          </label>
          <div className="min-w-0 flex-1">
            <input
              id="assistant-message"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                if (inputError) setInputError(undefined);
              }}
              maxLength={2000}
              aria-invalid={inputError ? true : undefined}
              aria-describedby={inputError ? "assistant-message-error" : undefined}
              placeholder={
                unavailable
                  ? unavailable.title
                  : "Ask about a workflow or authorized record"
              }
              className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${
                inputError
                  ? "border-rose-500 bg-rose-50 focus:ring-rose-400"
                  : "border-transparent focus:ring-slate-400"
              }`}
              disabled={pending || !available}
            />
          </div>
          <button
            type="submit"
            disabled={pending || !available || !input.trim()}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </form>
        {inputError ? (
          <p
            id="assistant-message-error"
            role="alert"
            className="px-2 text-sm text-rose-700"
          >
            {inputError}
          </p>
        ) : null}
      </div>
      {!hideHeader && (
        <p className="shrink-0 text-xs text-slate-500">
          The assistant can read records only. Use Enfold to take actions or
          make decisions.
        </p>
      )}
    </main>
  );
}
