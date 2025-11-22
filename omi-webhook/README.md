# Running OMI Audio Webhook Locally

## Quick Start

### 1. Run the Local Server

```bash
cd /home/subbu/unawkward/omi-audio-streaming
go run main_local.go
```

The server will:
- Start on port 8080 (or set `PORT` env var)
- Create an `audio_files/` directory
- Save all incoming audio as WAV files
- Log each request with UID and file size

### 2. Expose to Internet (for OMI device)

Since OMI device needs to reach your webhook, use ngrok or similar:

```bash
# In a separate terminal
ngrok http 8080
```

This gives you a public URL like: `https://abc123.ngrok.io`

### 3. Configure OMI App

1. Open OMI App on your phone
2. Go to Settings → Developer Mode
3. Set "Realtime audio bytes" to: `https://abc123.ngrok.io/audio`
4. Set "Every x seconds" to your preferred interval (e.g., 10)

### 4. Test Locally First

Test with webhook.site data:

```bash
# Fetch a sample chunk from webhook.site and send to local server
curl -X POST "http://localhost:8080/audio?uid=test123&sample_rate=16000" \
  --data-binary @/home/subbu/unawkward/tmp/omi-test/single-chunk.wav
```

## Changes from Original

### What was removed:
- ❌ Google Cloud Storage upload
- ❌ GCS credentials handling
- ❌ Environment variables for GCS

### What was added:
- ✅ Local `./audio_files/` directory
- ✅ Better logging
- ✅ Error handling for file operations

### What stayed the same:
- ✅ WAV header generation (16kHz, mono, 16-bit PCM)
- ✅ HTTP endpoint `/audio`
- ✅ Query params: `sample_rate` and `uid`

## File Output

Files are saved as: `DD_MM_YYYY_HH_MM_SS.wav`

Example: `22_11_2024_14_30_15.wav`

## MP3 Conversion (Optional)

If you want MP3 instead of WAV, you can convert them:

```bash
# Convert single file
ffmpeg -i audio_files/22_11_2024_14_30_15.wav audio_files/22_11_2024_14_30_15.mp3

# Convert all WAV files to MP3
for f in audio_files/*.wav; do
  ffmpeg -i "$f" -q:a 2 "${f%.wav}.mp3"
done
```

Or add MP3 encoding directly to the Go code using ffmpeg-go library.

## Integration with Unawkward

Once you have audio files saving locally, you can:

1. Process them with your existing `/api/awkward` endpoint
2. Send to OpenAI Whisper for transcription
3. Run awkwardness detection
4. Build conversation history across chunks

## Troubleshooting

**Port already in use:**
```bash
PORT=4001 go run main_local.go
```

**Permission denied:**
```bash
chmod +x main_local.go
```

**Can't reach from OMI device:**
- Make sure ngrok is running
- Use the HTTPS URL from ngrok (not http)
- Check firewall settings

