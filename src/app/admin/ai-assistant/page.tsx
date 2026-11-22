import { notFound } from "next/navigation";
import { AiAssistant } from "@/features/ai-assistant/AiAssistant";

export default function AiAssistantPage() {
  if (process.env.NEXT_PUBLIC_AI_ASSISTANT_ENABLED !== "true") notFound();
  return <AiAssistant />;
}
