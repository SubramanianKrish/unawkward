# Unawkward 🎙️

**v0.2.0** - AI-powered conversation companion with advanced analysis

Unawkward is a gentle real-time social companion that helps you navigate awkward conversations. It uses a two-stage AI pipeline to analyze your conversations and provide contextual rescue suggestions, all in an elegant, modern interface.

## ✨ Features

### Core Functionality
- **🎤 One-Tap Recording**: Elegant microphone button interface (tap to start/stop)
- **📝 Advanced Transcription**: OpenAI Whisper with segment-level timestamps
- **🎯 Multi-Factor Awkwardness Detection**: 
  - Pause duration analysis between speech segments
  - Filler word detection (uh, um, like, etc.)
  - Conversational flow analysis
  - AI reasoning about social dynamics
- **👥 Speaker Diarization**: Automatic speaker identification (A/B labeling)
- **💡 Context-Aware Suggestions**: 2-3 gentle rescue cues tailored to the situation
- **🔊 Voice Output**: Suggestions spoken aloud via ElevenLabs TTS
- **📊 Smart Status Indicator**: 
  - "Smooth" (0-30%) - Teal
  - "A bit tense" (31-60%) - Amber
  - "Awkward" (61-100%) - Red

### User Experience
- **🎨 Modern, Elegant UI**: Clean design with smooth animations
- **🌊 Waveform Visualization**: Animated during TTS playback
- **🐛 Collapsible Debug Panel**: View full transcript when needed
- **✨ Pulse Animation**: Visual feedback during recording
- **📱 Responsive Design**: Works on desktop and mobile browsers

## 🏗️ Tech Stack

### Frontend
- Vanilla JavaScript
- Web Audio API (MediaRecorder)
- Modern CSS with gradients and animations

### Backend
- Node.js + Express
- TypeScript
- Multer (file uploads)
- OpenAI API (Whisper + GPT-4)
- ElevenLabs API (Text-to-Speech)

## 📋 Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- OpenAI API key
- ElevenLabs API key (optional, for TTS feature)

## 🚀 Setup

1. **Clone the repository**
   ```bash
   cd unawkward
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   OPENAI_API_KEY=your_openai_api_key_here
   ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
   ELEVENLABS_VOICE_ID=your_voice_id_here
   PORT=4000
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   
   Navigate to `http://localhost:4000`

## 🎮 How to Use

1. **Tap the microphone button** to start recording
2. **Have your conversation** naturally
3. **Tap again** to stop and analyze
4. **Receive instant feedback**:
   - Status indicator shows conversation health
   - Percentage score appears below the meter
   - 2-3 gentle rescue suggestions appear
   - First suggestion is spoken aloud with waveform animation
5. **Toggle debug info** to see full transcript and analysis details

### Status Indicators

- **Smooth (0-30%)** 🟢: Engaged, natural conversation flow
- **A bit tense (31-60%)** 🟡: Some pauses or awkward moments detected
- **Awkward (61-100%)** 🔴: Significant tension, long pauses, or struggling conversation

## 📡 API Endpoints

### Two-Stage Pipeline Architecture

The system uses a sequential pipeline for comprehensive analysis:

### Stage 1: `POST /api/transcribe`

Transcribes audio and performs preliminary analysis.

**Request**: `multipart/form-data`
- `audio`: Audio file (webm format)

**Response**: `application/json`
```json
{
  "transcript": "Hey how are you? Um, I'm good thanks. Like, what about you?",
  "segments": [
    { "start": 0.0, "end": 1.5, "text": "Hey how are you?" },
    { "start": 2.0, "end": 4.2, "text": "Um, I'm good thanks." },
    { "start": 5.0, "end": 6.8, "text": "Like, what about you?" }
  ],
  "speakerBreakdown": {
    "turns": [
      { "speaker": "A", "text": "Hey how are you?" },
      { "speaker": "B", "text": "Um, I'm good thanks." },
      { "speaker": "A", "text": "Like, what about you?" }
    ]
  },
  "pauseDurations": [0.5, 0.8],
  "avgPause": 0.65,
  "pauseScore": 0.22,
  "fillerCount": 2,
  "fillerScore": 0.15
}
```

**Analysis includes:**
- Speech segment timestamps via Whisper
- Pause duration calculation
- Filler word detection (uh, um, like, etc.)
- Speaker diarization using GPT-4o-mini

### Stage 2: `POST /api/analyze`

Performs awkwardness reasoning and generates rescue suggestions.

**Request**: `application/json`
```json
{
  "transcript": "Hey how are you? Um, I'm good thanks. Like, what about you?",
  "speakerBreakdown": { "turns": [...] },
  "pauseScore": 0.22,
  "fillerScore": 0.15,
  "avgPause": 0.65,
  "fillerCount": 2,
  "userSpeaker": "A"
}
```

**Response**: `application/json`
```json
{
  "awkwardScore": 0.35,
  "awkwardSpeaker": "B",
  "shortSummary": "They gave short responses with filler words",
  "suggestions": [
    "Ask them how their week has been going so far.",
    "Share a small, honest story about your day.",
    "Gently switch the topic to something you both enjoy."
  ]
}
```

**Features:**
- AI reasoning about social dynamics
- Identifies struggling speaker
- Context-aware rescue suggestions
- Gentle, non-judgmental tone

### `POST /api/tts`

Converts text to speech using ElevenLabs.

**Request**: `application/json`
```json
{
  "text": "Ask them how their week has been going so far."
}
```

**Response**: `audio/mpeg`

Returns an MP3 audio stream for playback.

## 🔧 Project Structure

```
unawkward/
├── public/
│   ├── index.html          # Modern, elegant frontend UI
│   └── app.js              # Client-side logic and API orchestration
├── src/
│   ├── server.ts           # Express server setup
│   └── routes/
│       ├── transcribe.ts   # Stage 1: Whisper + analysis
│       ├── analyze.ts      # Stage 2: GPT reasoning
│       └── tts.ts          # Text-to-speech endpoint
├── reference/              # Reference implementations
│   ├── transcribe_analyze_gpt_ref.ts
│   └── awkwardness_reasoning_agent_gpt_ref.ts
├── tmp/                    # Temporary audio files (auto-created)
├── dist/                   # Compiled TypeScript (after build)
├── package.json
├── tsconfig.json
└── .env                    # Environment variables (create this)
```

## 🎯 How It Works

### Two-Stage AI Pipeline

#### Stage 1: Transcription & Analysis (`/api/transcribe`)
1. **Audio Capture**: Browser's MediaRecorder API captures audio in WebM format
2. **Upload**: Audio blob sent to transcribe endpoint
3. **Whisper Transcription**: OpenAI Whisper with `verbose_json` format
   - Extracts full transcript
   - Gets segment-level timestamps
4. **Pause Analysis**: Calculates pause durations between segments
   - Computes average pause length
   - Generates normalized pause score (0-1)
5. **Filler Detection**: Counts filler words (uh, um, like, etc.)
   - Tallies occurrences
   - Calculates filler score relative to word count
6. **Speaker Diarization**: GPT-4o-mini labels speakers
   - Splits transcript into turns
   - Assigns speaker labels (A/B)

#### Stage 2: Awkwardness Reasoning (`/api/analyze`)
7. **Context Integration**: Combines all data from Stage 1
8. **AI Reasoning**: GPT-4o-mini analyzes social dynamics
   - Evaluates overall awkwardness (0-1 scale)
   - Identifies which speaker is struggling
   - Generates 2-3 contextual rescue suggestions
9. **Response Delivery**: 
   - Status indicator updates with color
   - Suggestions appear on screen
   - First suggestion spoken via TTS
   - Waveform animates during playback

### Visual Feedback Loop
- Real-time status updates
- Smooth animations and transitions
- Non-judgmental, gentle presentation

## 🛠️ Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Run production server

## 🔐 Security Notes

- Never commit your `.env` file
- Keep API keys secure
- Audio files are temporarily stored in `/tmp` and deleted after processing
- Use HTTPS in production

## 🚀 Recent Updates (v0.2.0)

- ✅ **Two-stage pipeline architecture** for more accurate analysis
- ✅ **Segment-level timestamps** from Whisper API
- ✅ **Pause duration analysis** between speech segments
- ✅ **Filler word detection** (uh, um, like, etc.)
- ✅ **Speaker diarization** using GPT-4o-mini
- ✅ **Struggling speaker identification** in analysis
- ✅ **Complete UI redesign** with modern, elegant interface
- ✅ **One-tap recording** (simplified UX)
- ✅ **Waveform visualization** during TTS playback
- ✅ **Collapsible debug panel** for optional transcript view
- ✅ **Enhanced status indicators** with better color coding
- ✅ **Comprehensive logging** throughout pipeline

## 🐛 Roadmap / Future Enhancements

- [ ] Continuous recording mode with periodic analysis chunks
- [ ] Conversation history and session management
- [ ] User profiles and personalized suggestions
- [ ] Multi-speaker support (3+ people)
- [ ] Real-time streaming analysis
- [ ] Conversation analytics dashboard
- [ ] Export transcripts with timestamps
- [ ] Emotion detection from voice tone
- [ ] Integration with OMI wearable device
- [ ] Offline mode with local models

## 📝 License

ISC

## 👤 Author

Built with ❤️ as an AI conversation assistant experiment

---

**Current Version**: v0.2.0

**Status**: ✅ Advanced - Two-stage pipeline with pause/filler analysis, speaker diarization, and polished UI

**Last Updated**: November 2025

