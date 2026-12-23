import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";

export type AIResult = { text: string; provider: "gemini" | "groq"; model: string; usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number } };

export async function runTextTask(prompt: string): Promise<AIResult> {
  const failures: string[] = [];
  if (process.env.GEMINI_API_KEY) {
    try {
      const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const model = client.getGenerativeModel({ model: modelName });
      const response = await model.generateContent(prompt);
      const text = response.response.text();
      if (!text.trim()) throw new Error("Gemini returned empty text");
      const usage = response.response.usageMetadata;
      return { text, provider: "gemini", model: modelName, usage: usage ? { promptTokens: usage.promptTokenCount, completionTokens: usage.candidatesTokenCount, totalTokens: usage.totalTokenCount } : undefined };
    } catch (error) { failures.push("Gemini: " + (error instanceof Error ? error.message : String(error))); }
  }
  if (process.env.GROQ_API_KEY) {
    try {
      const modelName = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
      const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
      const response = await client.chat.completions.create({
        model: modelName,
        messages: [
          { role: "system", content: "You are a careful, evidence-first GeM seller operations assistant. Flag unknowns; never invent facts or claim portal access. Provide advisory drafts only." },
          { role: "user", content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 1800
      });
      const text = response.choices[0]?.message?.content || "";
      if (!text.trim()) throw new Error("Groq returned empty text");
      return { text, provider: "groq", model: modelName, usage: { promptTokens: response.usage?.prompt_tokens, completionTokens: response.usage?.completion_tokens, totalTokens: response.usage?.total_tokens } };
    } catch (error) { failures.push("Groq: " + (error instanceof Error ? error.message : String(error))); }
  }
  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) throw new Error("Configure GEMINI_API_KEY or GROQ_API_KEY in the server environment.");
  throw new Error("All configured AI providers failed. " + failures.join(" | "));
}
