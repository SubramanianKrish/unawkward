import { Router } from "express";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const router = Router();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

router.post("/", async (req, res) => {
  try {
    const {
      transcript,
      speakerBreakdown,
      pauseScore,
      fillerScore,
      avgPause,
      fillerCount,
      previousContext, // optional: last few turns from earlier chunks
      userSpeaker = "A", // the person wearing OMI
    } = req.body as any;

    if (!transcript || !speakerBreakdown) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const jsonForModel = {
      transcript,
      speakerBreakdown,
      pauseScore,
      fillerScore,
      avgPause,
      fillerCount,
      previousContext,
      userSpeaker,
    };

    const prompt = `
You are "Unawkward", a gentle real-time social companion.

You will receive:
- The latest conversation transcript
- A breakdown into speaker turns
- Numeric scores for pauses and filler words
- Which speaker is wearing the AI necklace (userSpeaker)

Your job:
1. Decide how awkward or tense the situation feels overall (0 to 1).
2. Decide which speaker is struggling more right now ("A", "B", or "unknown").
3. Generate 2–3 very short, gentle rescue cues for the WEARER of the device
   to say or do NEXT, that fit the context of the conversation.

Rules:
- Be kind, non-judgmental, and socially aware.
- Use simple language.
- Focus on open questions, empathy, or smooth topic changes.
- Each suggestion should be 5–15 words.
- Do NOT mention "awkward", "score", "analysis", or that you're an AI.

Input JSON:
"""${JSON.stringify(jsonForModel)}"""

Respond ONLY in valid JSON, like:
{
  "awkwardScore": 0.78,
  "awkwardSpeaker": "B",
  "shortSummary": "They asked a question and got short, hesitant replies.",
  "suggestions": [
    "Ask them how their week has been going so far.",
    "Share a small, honest story about your day.",
    "Gently switch the topic to something you both enjoy."
  ]
}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0].message.content ?? "{}";
    let parsed: {
      awkwardScore?: number;
      awkwardSpeaker?: string;
      shortSummary?: string;
      suggestions?: string[];
    };

    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {
        awkwardScore: 0.4,
        awkwardSpeaker: "unknown",
        shortSummary: "The conversation is a bit flat but not terrible.",
        suggestions: ["Ask them an open question about their day."],
      };
    }

    return res.json({
      awkwardScore: parsed.awkwardScore ?? 0.4,
      awkwardSpeaker: parsed.awkwardSpeaker ?? "unknown",
      shortSummary: parsed.shortSummary ?? "",
      suggestions: parsed.suggestions ?? [],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Coach reasoning failed" });
  }
});

export default router;
