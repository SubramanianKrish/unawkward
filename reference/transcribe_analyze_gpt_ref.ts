import { Router } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

type Segment = {
  start: number;
  end: number;
  text: string;
};

router.post("/", upload.single("audio"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: "No audio file" });
    }

    // --- 1) Save buffer as temp file (Node SDK likes streams) ---
    const tmpDir = path.join(__dirname, "../../tmp");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const tmpPath = path.join(tmpDir, `chunk-${Date.now()}.webm`);
    fs.writeFileSync(tmpPath, file.buffer);

    // --- 2) Transcribe with whisper-1 + verbose_json + segment timestamps ---
    const transcription: any = await openai.audio.transcriptions.create({
      file: fs.createReadStream(tmpPath),
      model: "whisper-1",
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
    });

    fs.unlinkSync(tmpPath);

    const segments: Segment[] = (transcription.segments || []).map(
      (s: any) => ({
        start: s.start,
        end: s.end,
        text: s.text.trim(),
      })
    );

    const transcript: string = transcription.text || segments
      .map((s: Segment) => s.text)
      .join(" ");

    // --- 3) Compute pause durations between segments ---
    const pauseDurations: number[] = [];
    for (let i = 0; i < segments.length - 1; i++) {
      const current = segments[i];
      const next = segments[i + 1];
      const pause = next.start - current.end;
      if (pause > 0) pauseDurations.push(pause);
    }

    const avgPause =
      pauseDurations.length > 0
        ? pauseDurations.reduce((a, b) => a + b, 0) / pauseDurations.length
        : 0;

    // Normalised 0–1 pauseScore (tweak as needed)
    const pauseScore = Math.min(1, avgPause / 3); // avg 3s+ => close to 1

    // --- 4) Filler word detection ---
    const fillers = ["uh", "um", "like", "you know", "anyway", "so yeah"];
    const lower = transcript.toLowerCase();
    let fillerCount = 0;
    for (const f of fillers) {
      const regex = new RegExp(`\\b${f.replace(" ", "\\s+")}\\b`, "g");
      const matches = lower.match(regex);
      if (matches) fillerCount += matches.length;
    }

    const wordCount = transcript.split(/\s+/).filter(Boolean).length || 1;
    const fillerScore = Math.min(1, fillerCount / (wordCount / 5)); // heuristic

    // --- 5) Speaker breakdown via GPT (text-based diarization) ---
    const diarizationPrompt = `
You are labelling speakers in a short transcript of a casual conversation.

Transcript:
"""${transcript}"""

1. Split the transcript into turns.
2. Assign each turn a speaker label "A" or "B" (if you're not sure, guess).
3. Preserve the order of turns.
4. Keep turns short and natural.

Respond ONLY as valid JSON:
{
  "turns": [
    { "speaker": "A", "text": "..." },
    { "speaker": "B", "text": "..." }
  ]
}
`;

    const diarization = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [{ role: "user", content: diarizationPrompt }],
      response_format: { type: "json_object" },
    });

    const diarizationRaw = diarization.choices[0].message.content ?? "{}";
    let speakerBreakdown: { turns: { speaker: string; text: string }[] } = {
      turns: [],
    };

    try {
      speakerBreakdown = JSON.parse(diarizationRaw);
    } catch {
      // fallback: single-speaker
      speakerBreakdown = {
        turns: [{ speaker: "A", text: transcript }],
      };
    }

    return res.json({
      transcript,
      segments,
      speakerBreakdown,
      pauseDurations,
      avgPause,
      pauseScore,
      fillerCount,
      fillerScore,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Transcribe + analyze failed" });
  }
});

export default router;
