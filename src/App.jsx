import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import "./App.css";

const API_URL = "https://smart-glasses-backend-production.up.railway.app";

// Ganti IP ini sesuai IP ESP32 kamu (cek Serial Monitor)
const ESP32_IP = "10.28.230.72";
const ESP32_STREAM_URL = `http://${ESP32_IP}/stream`;
const ESP32_CAPTURE_URL = `http://${ESP32_IP}/capture`;

// Kapasitas storage yang ditampilkan (statis, sesuai desain)
const STORAGE_CAPACITY_MB = 512;
// Perkiraan ukuran rata-rata satu foto ESP32-CAM, hanya untuk mengisi bar visual
const AVG_PHOTO_SIZE_MB = 0.35;

const NAV_ITEMS = [
  { key: "home", label: "Home" },
  { key: "review", label: "Review" },
  { key: "gallery", label: "Galeri" },
  { key: "storage", label: "Storage" },
];

function App() {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("...");
  const [streaming, setStreaming] = useState(false);
  const [streamUrl, setStreamUrl] = useState(null);
  const [page, setPage] = useState("home");
  const [heroImageOk, setHeroImageOk] = useState(true);

  const socketRef = useRef(null);

  useEffect(() => {
    const img = new Image();
    img.src = "/glasses.jpeg";
    img.onload = () => setHeroImageOk(true);
    img.onerror = () => setHeroImageOk(false);
  }, []);

  useEffect(() => {
    socketRef.current = io(API_URL, {
      transports: ["websocket"],
      reconnection: true,
      timeout: 10000,
    });

    getPhotos();

    socketRef.current.on("new-photo", (photo) => {
      setPhotos((prev) => [photo, ...prev]);
      setStatus("Foto baru tersimpan");
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, []);

  const getPhotos = async () => {
    try {
      const res = await axios.get(`${API_URL}/photos`);
      setPhotos(res.data);
    } catch (err) {
      console.log("Get photos error:", err);
    }
  };

  const deletePhoto = async (id) => {
    const ok = window.confirm("Yakin ingin menghapus foto ini?");
    if (!ok) return;
    try {
      await axios.delete(`${API_URL}/photos/${id}`);
      setPhotos((prev) => prev.filter((p) => p._id !== id));
    } catch (err) {
      console.log("Delete error:", err);
    }
  };

  const startStream = () => {
    setStreaming(true);
    setStreamUrl(ESP32_STREAM_URL);
    setStatus("Streaming aktif");
  };

  const stopStream = () => {
    setStreaming(false);
    setStreamUrl(null);
    setStatus("Streaming dihentikan");
  };

  const capturePhoto = async () => {
    if (loading) return;
    try {
      setLoading(true);
      setStatus("Mengambil foto...");
      await axios.get(ESP32_CAPTURE_URL);
      await getPhotos();
      setStatus("Foto berhasil diambil");
    } catch (err) {
      console.log(err);
      setStatus("Gagal mengambil foto");
    } finally {
      setLoading(false);
    }
  };

  const usedMb = Math.min(photos.length * AVG_PHOTO_SIZE_MB, STORAGE_CAPACITY_MB);
  const usedPercent = (usedMb / STORAGE_CAPACITY_MB) * 100;

  return (
    <div className="app-shell">
      {/* NAVBAR */}
      <div className="navbar">
        <h2 className="logo">Smart ESP32 Glasses</h2>
        <div className="nav-links">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              className={`nav-btn ${page === item.key ? "active" : ""}`}
              onClick={() => setPage(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="page">
        {/* HOME */}
        {page === "home" && (
          <div className="home-card">
            <div className="home-left">
              <h1>
                Selamat Datang di Dashboard
                <br />
                Smart ESP32 Glasses
              </h1>
              <p>
                Pusat kontrol utama untuk memantau dan mengelola kacamata
                pintar IoT Anda.
              </p>
              <button className="start-btn" onClick={() => setPage("review")}>
                Get Started
              </button>
            </div>
            <div
              className="home-right"
              style={
                heroImageOk
                  ? { backgroundImage: "url(/glasses.jpeg)" }
                  : undefined
              }
            >
              {!heroImageOk && (
                <span className="placeholder-text">Image Alat</span>
              )}
            </div>
          </div>
        )}

        {/* REVIEW */}
        {page === "review" && (
          <div className="panel-card review-card">
            <div className="review-left">
              <h1 className="section-title">
                Review Camera And
                <br />
                Camera Control
              </h1>
              <p className="section-subtitle">Control Panel Smart ESP32 Glasses</p>

              <div className="review-buttons">
                <button
                  className="pill-btn orange"
                  onClick={startStream}
                  disabled={loading || streaming}
                >
                  START STREAM
                </button>
                <button
                  className="pill-btn red"
                  onClick={stopStream}
                  disabled={loading || !streaming}
                >
                  STOP STREAM
                </button>
              </div>

              <div className="review-buttons review-buttons-secondary">
                <button
                  className="pill-btn blue"
                  onClick={capturePhoto}
                  disabled={loading || !streaming}
                >
                  {loading ? "MOHON TUNGGU..." : "PHOTO"}
                </button>
              </div>
            </div>

            <div className="review-right">
              {streamUrl ? (
                <img src={streamUrl} alt="ESP32 stream" />
              ) : (
                <span className="status-text">STATUS : {status}</span>
              )}
            </div>
          </div>
        )}

        {/* GALERI */}
        {page === "gallery" && (
          <div className="panel-card">
            <h1 className="section-title">Galery And Collection</h1>
            <p className="section-subtitle">Galery Photo</p>

            <div className="gallery-grid-wrap">
              {photos.length === 0 ? (
                <p className="empty-note">Belum ada foto.</p>
              ) : (
                <div className="gallery-grid">
                  {photos.map((photo) => (
                    <div className="gallery-tile" key={photo._id}>
                      <img src={photo.imageUrl} alt="captured" />
                      <button
                        className="delete-btn"
                        onClick={() => deletePhoto(photo._id)}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STORAGE */}
        {page === "storage" && (
          <div>
            <div className="panel-card" style={{ marginBottom: 20 }}>
              <div className="storage-top">
                <h1>Storage</h1>
                <span className="storage-used">
                  {usedMb.toFixed(2).replace(".", ",")} MB of{" "}
                  {STORAGE_CAPACITY_MB} MB used
                </span>
              </div>

              <div className="storage-bar-track">
                <div
                  className="storage-bar-fill"
                  style={{ width: `${usedPercent}%` }}
                />
              </div>

              <div className="storage-legend">
                <span className="legend-dot" />
                Photos
              </div>
            </div>

            <div className="storage-list-item">
              <span className="legend-square" />
              <span>Photos ({photos.length})</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
