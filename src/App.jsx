
import { useRef, useState } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import "./App.css";

const App = () => {
  const ffmpegRef = useRef(new FFmpeg());

  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [outputName, setOutputName] = useState("");

  const loadFFmpeg = async () => {
    const ffmpeg = ffmpegRef.current;

    if (ffmpeg.loaded) return;

    const baseURL =
      "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm";

    ffmpeg.on("progress", ({ progress }) => {
      setProgress(Math.min(100, Math.round(progress * 100)));
    });

    await ffmpeg.load({
      coreURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.js`,
        "text/javascript"
      ),
      wasmURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.wasm`,
        "application/wasm"
      ),
    });
  };

  const convertVideo = async () => {
    let inputBlob;

    if (file) {
      inputBlob = file;
    } else if (url.trim()) {
      setStatus("Fetching media URL...");

      const response = await fetch(url.trim());

      if (!response.ok) {
        throw new Error("Unable to access the media URL.");
      }

      inputBlob = await response.blob();

      if (!inputBlob.type.startsWith("video/") &&
          !inputBlob.type.startsWith("audio/") &&
          inputBlob.type !== "application/octet-stream") {
        throw new Error("The URL does not appear to point to a media file.");
      }
    } else {
      throw new Error("Please select a video or enter a URL.");
    }

    setStatus("Loading FFmpeg...");
    await loadFFmpeg();

    const ffmpeg = ffmpegRef.current;

    const inputName = "input_media";
    const outputFile = "converted_audio.mp3";

    setStatus("Preparing video...");
    setProgress(0);

    await ffmpeg.writeFile(inputName, await fetchFile(inputBlob));

    setStatus("Converting to MP3...");

    await ffmpeg.exec([
      "-i", inputName,
      "-vn",
      "-codec:a", "libmp3lame",
      "-b:a", "192k",
      outputFile
    ]);

    const data = await ffmpeg.readFile(outputFile);

    const blob = new Blob([data], { type: "audio/mpeg" });
    const objectUrl = URL.createObjectURL(blob);

    setDownloadUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return objectUrl;
    });

    const originalName = file?.name
      ? file.name.replace(/\.[^/.]+$/, "")
      : "converted_audio";

    setOutputName(`${originalName}.mp3`);
    setProgress(100);
    setStatus("Conversion completed!");
  };

  const handleConvert = async () => {
    try {
      setLoading(true);
      setDownloadUrl("");
      setStatus("Starting conversion...");
      await convertVideo();
    } catch (error) {
      console.error(error);
      setStatus(error.message || "Conversion failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("video/") &&
        !selectedFile.type.startsWith("audio/")) {
      setStatus("Please select a valid video or audio file.");
      return;
    }

    setFile(selectedFile);
    setUrl("");
    setDownloadUrl("");
    setStatus("");
    setProgress(0);
  };

  const reset = () => {
    setFile(null);
    setUrl("");
    setDownloadUrl("");
    setProgress(0);
    setStatus("");

    const input = document.getElementById("fileInput");
    if (input) input.value = "";
  };

  
  return (
    <div className="app">
      <header className="header">
        <a href="#" className="logo">
          <span>♫</span> AudioConvert
        </a>
        <span className="header-label">FREE MP3 CONVERTER</span>
      </header>

      <main className="main">
        <section className="converter">
          <div className="hero">
            <h1>Video to <span>MP3</span></h1>
            <p>Convert your videos into audio instantly.</p>
          </div>

          <label className="upload-area" htmlFor="fileInput">
            <div className="upload-icon">↑</div>
            <strong>{file ? file.name : "Choose a video file"}</strong>
            <span>{file ? "File selected" : "Click to browse or select a file"}</span>
            <input
              id="fileInput"
              type="file"
              accept="video/*,audio/*"
              onChange={handleFileChange}
              disabled={loading}
              hidden
            />
          </label>

          <div className="separator"><span>OR</span></div>

          <input
            className="url-input"
            type="url"
            placeholder="Paste direct video URL..."
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setFile(null);
              setDownloadUrl("");
              setStatus("");
            }}
            disabled={loading}
          />

          <button
            className="convert-button"
            onClick={handleConvert}
            disabled={loading || (!file && !url.trim())}
          >
            {loading ? "Converting..." : "Convert to MP3 →"}
          </button>

          {status && (
            <div className="progress-section">
              <div className="progress-text">
                <span>{status}</span>
                <span>{progress}%</span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {downloadUrl && (
            <div className="download-section">
              <span>✓ Conversion completed!</span>
              <a href={downloadUrl} download={outputName}>
                ↓ Download MP3
              </a>
            </div>
          )}

          <div className="bottom-text">
            🔒 Private processing · No upload required
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;