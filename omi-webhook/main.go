package main

import (
	"encoding/binary"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const (
	numChannels   = 1     // Mono audio
	sampleRate    = 16000 // 16kHz
	bitsPerSample = 16    // 16 bits per sample
)

// CreateWAVHeader generates a WAV header for the given data length
func createWAVHeader(dataLength int) []byte {
	byteRate := sampleRate * numChannels * bitsPerSample / 8
	blockAlign := numChannels * bitsPerSample / 8
	header := make([]byte, 44)

	copy(header[0:4], []byte("RIFF"))
	binary.LittleEndian.PutUint32(header[4:8], uint32(36+dataLength))
	copy(header[8:12], []byte("WAVE"))

	copy(header[12:16], []byte("fmt "))
	binary.LittleEndian.PutUint32(header[16:20], 16)
	binary.LittleEndian.PutUint16(header[20:22], 1)
	binary.LittleEndian.PutUint16(header[22:24], uint16(numChannels))
	binary.LittleEndian.PutUint32(header[24:28], uint32(sampleRate))
	binary.LittleEndian.PutUint32(header[28:32], uint32(byteRate))
	binary.LittleEndian.PutUint16(header[32:34], uint16(blockAlign))
	binary.LittleEndian.PutUint16(header[34:36], bitsPerSample)

	copy(header[36:40], []byte("data"))
	binary.LittleEndian.PutUint32(header[40:44], uint32(dataLength))

	return header
}

func handlePostAudio(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	sampleRateParam := query.Get("sample_rate")
	uid := query.Get("uid")

	log.Printf("Received request from uid: %s", uid)
	log.Printf("Requested sample rate: %s", sampleRateParam)

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Failed to read request body", http.StatusBadRequest)
		return
	}
	defer r.Body.Close()

	log.Printf("Received %d bytes of audio data", len(body))

	currentTime := time.Now()
	filename := fmt.Sprintf("%02d_%02d_%04d_%02d_%02d_%02d.wav",
		currentTime.Day(),
		currentTime.Month(),
		currentTime.Year(),
		currentTime.Hour(),
		currentTime.Minute(),
		currentTime.Second())

	// Create audio directory if it doesn't exist
	audioDir := "./audio_files"
	if err := os.MkdirAll(audioDir, 0755); err != nil {
		log.Printf("Failed to create audio directory: %v", err)
		http.Error(w, "Failed to create audio directory", http.StatusInternalServerError)
		return
	}

	filePath := filepath.Join(audioDir, filename)

	header := createWAVHeader(len(body))

	// Write WAV file
	file, err := os.Create(filePath)
	if err != nil {
		log.Printf("Failed to create file: %v", err)
		http.Error(w, "Failed to create file", http.StatusInternalServerError)
		return
	}
	defer file.Close()

	// Write WAV header and audio data
	if _, err := file.Write(header); err != nil {
		log.Printf("Failed to write header: %v", err)
		http.Error(w, "Failed to write header", http.StatusInternalServerError)
		return
	}

	if _, err := file.Write(body); err != nil {
		log.Printf("Failed to write audio data: %v", err)
		http.Error(w, "Failed to write audio data", http.StatusInternalServerError)
		return
	}

	log.Printf("✅ Audio saved to: %s", filePath)

	w.WriteHeader(http.StatusOK)
	w.Write([]byte(fmt.Sprintf("Audio bytes received and saved as %s", filename)))
}

func main() {
	http.HandleFunc("/audio", handlePostAudio)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	
	log.Printf("🎙️  OMI Audio Webhook Server")
	log.Printf("Server starting on port %s...", port)
	log.Printf("Audio files will be saved to: ./audio_files/")
	log.Printf("Endpoint: http://localhost:%s/audio", port)
	
	log.Fatal(http.ListenAndServe(":"+port, nil))
}

