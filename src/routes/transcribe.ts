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
    console.log("\n=== [TRANSCRIBE] Stage 1: Audio Processing Started ===");
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: "No audio file" });
    }

    console.log(`[TRANSCRIBE] Audio file received: ${file.size} bytes`);

    // --- 1) Save buffer as temp file (Node SDK likes streams) ---
    const tmpDir = path.join(__dirname, "../../tmp");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const tmpPath = path.join(tmpDir, `chunk-${Date.now()}.webm`);
    fs.writeFileSync(tmpPath, file.buffer);
    console.log(`[TRANSCRIBE] Saved to temp file: ${tmpPath}`);

    // --- 2) Transcribe with whisper-1 + verbose_json + segment timestamps ---
    console.log("[TRANSCRIBE] Calling OpenAI Whisper API...");
    const transcription: any = await openai.audio.transcriptions.create({
      file: fs.createReadStream(tmpPath),
      model: "whisper-1",
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
    });

    fs.unlinkSync(tmpPath);
    console.log("[TRANSCRIBE] Transcription completed, temp file deleted");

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

    console.log(`[TRANSCRIBE] Transcript: "${transcript}"`);
    console.log(`[TRANSCRIBE] Found ${segments.length} segments`);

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

    console.log(`[TRANSCRIBE] Pause analysis: ${pauseDurations.length} pauses detected`);
    console.log(`[TRANSCRIBE] Average pause: ${avgPause.toFixed(2)}s, Score: ${pauseScore.toFixed(2)}`);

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

    console.log(`[TRANSCRIBE] Filler words: ${fillerCount} found in ${wordCount} words`);
    console.log(`[TRANSCRIBE] Filler score: ${fillerScore.toFixed(2)}`);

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

    console.log("[TRANSCRIBE] Calling GPT for speaker diarization...");
    const diarization = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: diarizationPrompt }],
      response_format: { type: "json_object" },
    });

    const diarizationRaw = diarization.choices[0].message.content ?? "{}";
    console.log("[TRANSCRIBE] Speaker diarization completed");
    let speakerBreakdown: { turns: { speaker: string; text: string }[] } = {
      turns: [],
    };

    try {
      speakerBreakdown = JSON.parse(diarizationRaw);
      console.log(`[TRANSCRIBE] Speaker breakdown: ${speakerBreakdown.turns.length} turns identified`);
      speakerBreakdown.turns.forEach((turn, i) => {
        console.log(`[TRANSCRIBE]   Turn ${i + 1} - Speaker ${turn.speaker}: "${turn.text.substring(0, 50)}${turn.text.length > 50 ? '...' : ''}"`);
      });
    } catch {
      // fallback: single-speaker
      console.log("[TRANSCRIBE] Diarization parsing failed, using single-speaker fallback");
      speakerBreakdown = {
        turns: [{ speaker: "A", text: transcript }],
      };
    }

    const result = {
      transcript,
      segments,
      speakerBreakdown,
      pauseDurations,
      avgPause,
      pauseScore,
      fillerCount,
      fillerScore,
    };

    console.log("[TRANSCRIBE] === Stage 1 Complete ===");
    console.log("[TRANSCRIBE] Output summary:", {
      transcriptLength: transcript.length,
      segmentCount: segments.length,
      speakerTurns: speakerBreakdown.turns.length,
      pauseScore: pauseScore.toFixed(2),
      fillerScore: fillerScore.toFixed(2),
    });
    console.log();

    return res.json(result);
  } catch (err) {
    console.error("[TRANSCRIBE] ERROR:", err);
    return res.status(500).json({ error: "Transcribe + analyze failed" });
  }
});

export default router;

