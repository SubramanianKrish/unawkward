import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// serve static frontend
app.use(express.static(path.join(__dirname, "..", "public")));

// API routes
import transcribeRouter from "./routes/transcribe";
import analyzeRouter from "./routes/analyze";
import ttsRouter from "./routes/tts";

app.use("/api/transcribe", transcribeRouter);
app.use("/api/analyze", analyzeRouter);
app.use("/api/tts", ttsRouter);

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
