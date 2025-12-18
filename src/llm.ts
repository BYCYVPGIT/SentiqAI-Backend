import OpenAI from "openai";

const openaiApiKey = process.env.OPENAI_API_KEY;

const client = openaiApiKey
  ? new OpenAI({ apiKey: openaiApiKey })
  : null;

export const hasLLM = Boolean(client);

export async function generateText({
  prompt,
  system
}: {
  prompt: string;
  system?: string;
}): Promise<string> {
  if (!client) {
    return `[stubbed LLM] ${prompt}`;
  }

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [
      ...(system ? [{ role: "system" as const, content: system }] : []),
      { role: "user" as const, content: prompt }
    ],
    temperature: 0.4,
    max_tokens: 300
  });

  return completion.choices[0]?.message?.content ?? "";
}


