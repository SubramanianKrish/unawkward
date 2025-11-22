let mediaRecorder = null;
let chunks = [];
let isRecording = false;

const meter = document.getElementById("meter");
const suggestionsEl = document.getElementById("suggestions");
const transcriptEl = document.getElementById("transcript");
const micBtn = document.getElementById("micBtn");
const debugToggle = document.getElementById("debugToggle");
const debugContent = document.getElementById("debugContent");
const waveform = document.getElementById("waveform");

// Debug toggle functionality
debugToggle.onclick = () => {
  debugContent.classList.toggle("visible");
  debugToggle.textContent = debugContent.classList.contains("visible") 
    ? "Hide Debug Info" 
    : "Show Debug Info";
};

// Microphone button functionality
micBtn.onclick = async () => {
  if (isRecording) {
    // Stop recording
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      micBtn.classList.remove("recording");
      isRecording = false;
    }
  } else {
    // Start recording
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });

      chunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        await sendChunk(blob);
        // Stop all tracks to release the microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      micBtn.classList.add("recording");
      isRecording = true;
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Unable to access microphone. Please check permissions.");
    }
  }
};

async function sendChunk(blob) {
  const formData = new FormData();
  formData.append("audio", blob, "chunk.webm");

  // Stage 1: Transcribe and analyze audio
  const transcribeRes = await fetch("/api/transcribe", {
    method: "POST",
    body: formData,
  });

  const transcribeData = await transcribeRes.json();
  
  // Stage 2: Get awkwardness analysis and rescue cues
  const analyzeRes = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript: transcribeData.transcript,
      speakerBreakdown: transcribeData.speakerBreakdown,
      pauseScore: transcribeData.pauseScore,
      fillerScore: transcribeData.fillerScore,
      avgPause: transcribeData.avgPause,
      fillerCount: transcribeData.fillerCount,
      userSpeaker: "A", // default to speaker A as the device wearer
    }),
  });

  const analyzeData = await analyzeRes.json();
  const score = analyzeData.awkwardScore || 0;
  const suggestions = analyzeData.suggestions || [];

  // update meter with color-coded status
  const pct = Math.round(score * 100);
  let statusText = "Smooth";
  let statusColor = "#5ce1b8"; // mint/teal
  
  if (score > 0.6) {
    statusText = "Awkward";
    statusColor = "#ef4444"; // red
  } else if (score > 0.3) {
    statusText = "A bit tense";
    statusColor = "#f59e0b"; // amber
  }
  
  meter.innerHTML = `<span style="color: ${statusColor}">${statusText}</span> (${pct}%)`;

  // update transcript
  transcriptEl.textContent += "\n" + (transcribeData.transcript || "");

  // update suggestions only if we have new ones
  if (suggestions.length > 0) {
    suggestionsEl.innerHTML = "";
    suggestions.forEach((s) => {
      const li = document.createElement("li");
      li.textContent = s;
      suggestionsEl.appendChild(li);
    });
    
    // speak first suggestion
    speakText(suggestions[0]);
  }
}

async function speakText(text) {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    const arrayBuffer = await res.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    
    // Start waveform animation when audio starts playing
    audio.addEventListener('play', () => {
      startWaveformAnimation();
    });
    
    // Stop waveform animation when audio ends
    audio.addEventListener('ended', () => {
      stopWaveformAnimation();
    });
    
    // Stop waveform if there's an error
    audio.addEventListener('error', () => {
      stopWaveformAnimation();
    });
    
    audio.play();
  } catch (e) {
    console.error("TTS error", e);
    stopWaveformAnimation();
  }
}

// Waveform animation
let waveformInterval = null;

function startWaveformAnimation() {
  const bars = waveform.querySelectorAll(".waveform-bar");
  waveform.style.opacity = "0.6";
  
  waveformInterval = setInterval(() => {
    bars.forEach((bar) => {
      const randomHeight = Math.random() * 30 + 8;
      bar.style.height = randomHeight + "px";
    });
  }, 150);
}

function stopWaveformAnimation() {
  if (waveformInterval) {
    clearInterval(waveformInterval);
    waveformInterval = null;
  }
  
  // Reset bars to static state
  const bars = waveform.querySelectorAll(".waveform-bar");
  const staticHeights = [8, 16, 12, 20, 24, 18, 28, 22, 16, 24, 20, 14, 10, 16, 12];
  bars.forEach((bar, i) => {
    bar.style.height = staticHeights[i] + "px";
  });
  waveform.style.opacity = "0.3";
}
