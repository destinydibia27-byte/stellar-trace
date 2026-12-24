import Groq from "groq-sdk";
import type { Complete } from "./explain";

const claim = {
  type: "object",
  properties: { text: { type: "string" }, evidenceIds: { type: "array", items: { type: "string" } } },
  required: ["text", "evidenceIds"],
  additionalProperties: false,
};
const schema = {
  type: "object",
  properties: { happened: claim, likelyCause: claim, nextCheck: claim, insufficientEvidence: { type: "boolean" } },
  required: ["happened", "likelyCause", "nextCheck", "insufficientEvidence"],
  additionalProperties: false,
};

export function groqComplete(apiKey: string): Complete {
  const client = new Groq({ apiKey, timeout: 20_000, maxRetries: 1 });
  return async (system, user) => {
    const response = await client.chat.completions.create({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      temperature: 0,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_schema", json_schema: { name: "explanation", strict: true, schema } },
    });
    return response.choices[0]?.message.content ?? "";
  };
}
