"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

type ChatResult = {
  trace_id?: string;
  conversation_id: string;
  answer: string;
  sources?: string[] | null;
  tool_runs?: Array<{ name: string; status: string }> | null;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null;
  model?: string;
  latency_ms?: number;
};
type Message = { role: "user" | "assistant"; text: string; result?: ChatResult };

export function AiAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || pending) return;
    setMessages((items) => [...items, { role: "user", text: message }]);
    setInput("");
    setError(undefined);
    setPending(true);
    try {
      const response = await apiClient.post<ApiResponse<ChatResult>>("/admin/ai-assistant/chat", {
        conversation_id: conversationId,
        message,
      });
      const result = response.data;
      setConversationId(result.conversation_id);
      setMessages((items) => [...items, { role: "assistant", text: result.answer, result }]);
    } catch (cause) {
      const failure = cause as { response?: { data?: { detail?: string; message?: string } } };
      setError(failure.response?.data?.message || failure.response?.data?.detail || "The assistant could not complete this request.");
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setMessages([]);
    setConversationId(undefined);
    setError(undefined);
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Development spike · read only</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">Enfold Assistant</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">Ask about Enfold workflows or records available to your selected Site and account permissions.</p>
        </div>
        <button type="button" onClick={reset} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50" aria-label="Start a new conversation">
          New chat
        </button>
      </header>

      <section className="flex-1 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-label="Conversation" aria-live="polite">
        {messages.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Try “How do invitations work?” or ask about an invitation in the selected Site.</p>}
        {messages.map((message, index) => (
          <article key={`${index}-${message.role}`} className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-slate-900 text-white" : "bg-slate-100 text-slate-900"}`}>
            <p className="whitespace-pre-wrap">{message.text}</p>
            {message.result && <details className="mt-3 border-t border-slate-300 pt-2 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium">Developer diagnostics</summary>
              <p className="mt-2">Model: {message.result.model ?? "not reported"} · tokens: {message.result.usage?.total_tokens ?? "not reported"} · latency: {message.result.latency_ms ?? "not reported"} ms</p>
              {message.result.trace_id && <p className="mt-1">Trace ID: {message.result.trace_id}</p>}
              {(message.result.tool_runs ?? []).length > 0 && <p className="mt-1">Tools: {(message.result.tool_runs ?? []).map((run) => `${run.name} (${run.status})`).join(", ")}</p>}
              {(message.result.sources ?? []).length > 0 && <p className="mt-1">Sources: {(message.result.sources ?? []).join(", ")}</p>}
            </details>}
          </article>
        ))}
        {pending && <p className="text-sm text-slate-500" role="status">Checking authorized sources…</p>}
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{error}</p>}
      </section>

      <form onSubmit={send} className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <label className="sr-only" htmlFor="assistant-message">Message</label>
        <input id="assistant-message" value={input} onChange={(event) => setInput(event.target.value)} maxLength={2000} placeholder="Ask about a workflow or authorized record" className="min-w-0 flex-1 rounded-xl px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-slate-400" disabled={pending} />
        <button type="submit" disabled={pending || !input.trim()} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Send</button>
      </form>
      <p className="text-xs text-slate-500">The assistant can read records only. Continue to use Enfold for actions and decisions.</p>
    </main>
  );
}
