import React, { useEffect, useRef, useState } from "react"
import { beginYouTubeLogin, finishYouTubeLogin, refreshYouTubeToken } from "./youtubeAuth"
import {
  extractPlaylistId,
  fetchPublicPlaylistInfo,
  fetchPublicPlaylistTracks,
} from "./spotifyPublic"
import Navbar from "./navbar"
import "./global.css"
import {
  createYouTubePlaylist,
  searchYouTubeSong,
  safeAddVideo,
} from "./youtubeApi"

const label = {
  fontSize: "11px",
  letterSpacing: "0.182em",
  textTransform: "uppercase",
  fontFamily: "'Inter', sans-serif",
  fontWeight: 400,
}

const pillBtn = {
  background: "#ffffff",
  color: "#090a0b",
  border: "none",
  borderRadius: "9999px",
  padding: "12px 22px",
  ...label,
  cursor: "pointer",
  boxShadow: "rgba(0,0,0,0.2) 0px 18px 20px 0px",
}

export default function App() {
  const [playlistUrl, setPlaylistUrl] = useState("")
  const [playlistId, setPlaylistId] = useState(null)
  const [playlistName, setPlaylistName] = useState("")
  const [trackCount, setTrackCount] = useState(0)
  const [tracks, setTracks] = useState([])
  const [showTracks, setShowTracks] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isConverting, setIsConverting] = useState(false)
  const [currentTrack, setCurrentTrack] = useState("")
  const [progress, setProgress] = useState(0)
  const [totalTracks, setTotalTracks] = useState(0)
  const [finishedPlaylistUrl, setFinishedPlaylistUrl] = useState(null)
  const [error, setError] = useState("")
  const [ytConnected, setYtConnected] = useState(
    !!localStorage.getItem("youtube_token"),
  )
  const playlistRef = useRef(null)

  useEffect(() => {
    async function handleAuth() {
      const params = new URLSearchParams(window.location.search)
      const state = params.get("state")
      if (state === "youtube") {
        const token = await finishYouTubeLogin()
        if (token) {
          setYtConnected(true)
        } else {
          setError("YouTube login failed. Please try again.")
        }
      }
    }
    handleAuth()
  }, [])

  async function loadPlaylist() {
    setError("")
    setPlaylistId(null)
    setPlaylistName("")
    setTracks([])
    setShowTracks(false)

    const id = extractPlaylistId(playlistUrl.trim())
    if (!id) {
      setError("Couldn't find a playlist ID in that URL.")
      return
    }

    setIsLoading(true)
    try {
      const info = await fetchPublicPlaylistInfo(id)
      setPlaylistId(id)
      setPlaylistName(info.name)
      setTrackCount(info.tracks?.total ?? 0)
      setTimeout(
        () =>
          playlistRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          }),
        50,
      )
    } catch (e) {
      console.error(e)
      setError(`${e.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  async function loadTracks() {
    if (!playlistId) return
    try {
      const data = await fetchPublicPlaylistTracks(playlistId)
      setTracks(data)
      setShowTracks(true)
    } catch (e) {
      console.error(e)
      setError("Failed to load tracks.")
    }
  }

  async function convertPlaylist() {
    if (!playlistId) return
    let youtubeToken = localStorage.getItem("youtube_token")
    if (!youtubeToken) return alert("Log in to YouTube first.")
    // Refresh the access token before converting
    const refreshed = await refreshYouTubeToken()
    if (refreshed) {
      youtubeToken = refreshed
    } else {
      // Refresh failed — token is expired and can't be renewed, force re-login
      localStorage.removeItem("youtube_token")
      localStorage.removeItem("youtube_refresh_token")
      setYtConnected(false)
      return alert("Your YouTube session expired. Please log in again.")
    }

    try {
      let playlistTracks = tracks
      if (playlistTracks.length === 0) {
        playlistTracks = await fetchPublicPlaylistTracks(playlistId)
        setTracks(playlistTracks)
      }

      const ytPlaylist = await createYouTubePlaylist(
        `${playlistName} [YoutoSpot]`,
      )
      const ytPlaylistId = ytPlaylist.id
      if (!ytPlaylistId) return alert("Failed to create YouTube playlist.")

      setIsConverting(true)
      setTotalTracks(playlistTracks.length)
      setProgress(0)
      setFinishedPlaylistUrl(null)

      const usedIds = new Set()
      let index = 0

      for (const item of playlistTracks) {
        index++
        const track = item.track
        const name = track?.name
        const artist = track?.artists?.[0]?.name
        if (!name || !artist) {
          setProgress(index)
          continue
        }

        setCurrentTrack(`${name} — ${artist}`)
        const videoId = await searchYouTubeSong(`${name} ${artist}`)
        if (videoId && !usedIds.has(videoId)) {
          usedIds.add(videoId)
          await safeAddVideo(ytPlaylistId, videoId)
        }
        setProgress(index)
        await new Promise((r) => setTimeout(r, 100))
      }

      setFinishedPlaylistUrl(
        `https://www.youtube.com/playlist?list=${ytPlaylistId}`,
      )
    } catch (err) {
      console.error(err)
      alert("Error during conversion.")
    }
  }

  return (
    <>
      <Navbar ytConnected={ytConnected} />
      {/* CONVERSION MODAL */}
      {isConverting && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: "#090a0b",
              border: "1px solid rgba(255,255,255,0.07)",
              padding: "48px 52px",
              width: "480px",
              maxWidth: "90vw",
              borderRadius: "30px",
              textAlign: "center",
              boxShadow: "rgba(0,0,0,0.4) 0px 24px 40px 0px",
            }}
          >
            <p
              style={{
                ...label,
                color: "var(--color-mist)",
                margin: "0 0 12px 0",
              }}
            >
              {progress < totalTracks ? "Converting" : "Done"}
            </p>

            <h2
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: "38px",
                fontWeight: 400,
                color: "var(--color-bone)",
                margin: "0 0 32px 0",
                lineHeight: 1,
              }}
            >
              {progress < totalTracks
                ? "Moving your music."
                : "Playlist ready."}
            </h2>

            {progress < totalTracks && (
              <>
                <div
                  style={{
                    height: "2px",
                    width: "100%",
                    background: "var(--color-graphite)",
                    borderRadius: "999px",
                    overflow: "hidden",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${(progress / totalTracks) * 100}%`,
                      background: "var(--color-amethyst)",
                      transition: "width 0.25s ease",
                    }}
                  />
                </div>
                <p
                  style={{
                    ...label,
                    color: "var(--color-mist)",
                    margin: "0 0 10px 0",
                  }}
                >
                  {progress} / {totalTracks}
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: "var(--color-frost)",
                    margin: 0,
                    fontFamily: "'Inter', sans-serif",
                  }}
                >
                  {currentTrack}
                </p>
              </>
            )}

            {progress === totalTracks && finishedPlaylistUrl && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <button
                  className="pill-btn"
                  onClick={() => window.open(finishedPlaylistUrl, "_blank")}
                  style={pillBtn}
                >
                  Open on YouTube →
                </button>
                <button
                  className="ghost-btn"
                  onClick={() => {
                    setIsConverting(false)
                    setFinishedPlaylistUrl(null)
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    ...label,
                    color: "var(--color-mist)",
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* HERO */}
      <div
        style={{
          minHeight: "100vh",
          width: "100%",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: "0px",
          paddingBottom: "30px",
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        {/* Cloud gif background */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "url('/giphy.gif')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            zIndex: 0,
          }}
        />
        {/* Dark overlay to keep editorial feel */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(9,10,11,0.82) 0%, rgba(15,16,17,0.55) 40%, rgba(26,71,136,0.65) 70%, rgba(15,16,17,0.98) 100%)",
            zIndex: 1,
          }}
        />
        {/* All content sits above the overlay */}
        <div
          style={{
            position: "relative",
            zIndex: 2,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            width: "100%",
          }}
        >
          {/* Headline */}
          <h1
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: "clamp(56px, 8vw, 96px)",
              fontWeight: 300,
              color: "var(--color-bone)",
              margin: 0,
              lineHeight: 0.9,
              letterSpacing: "-0.02em",
              textAlign: "center",
            }}
          >
            YoutoSpot
          </h1>

          {/* Subtitle */}
          <p
            style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: "18px",
              fontWeight: 300,
              color: "var(--color-frost)",
              marginTop: "20px",
              marginBottom: "48px",
              textAlign: "center",
              lineHeight: 1.41,
            }}
          >
            Convert your Spotify playlists to YouTube
          </p>

          {/* Frosted glass input */}
          <div
            style={{
              width: "90%",
              maxWidth: "660px",
              background: "rgba(46,46,46,0.75)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              borderRadius: "var(--radius-input)",
              padding: "6px 6px 6px 24px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <input
              type="text"
              className="url-input"
              placeholder="Paste Spotify playlist URL…"
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadPlaylist()}
              style={{
                flex: 1,
                background: "none",
                border: "none",
                outline: "none",
                fontSize: "16px",
                fontFamily: "'Inter', sans-serif",
              }}
            />
            {!ytConnected && (
              <button
                className="pill-btn"
                onClick={beginYouTubeLogin}
                style={{
                  ...pillBtn,
                  background: "rgba(255,255,255,0.12)",
                  color: "#ffffff",
                  boxShadow: "none",
                  border: "1px solid rgba(255,255,255,0.15)",
                }}
              >
                Login YouTube →
              </button>
            )}
            <button
              className="pill-btn"
              onClick={loadPlaylist}
              disabled={isLoading}
              style={{ ...pillBtn, opacity: isLoading ? 0.6 : 1 }}
            >
              {isLoading ? "Loading…" : "Load →"}
            </button>
          </div>

          {error && (
            <p
              style={{
                marginTop: "16px",
                fontFamily: "'Inter', sans-serif",
                fontSize: "14px",
                color: "var(--color-frost)",
                textAlign: "center",
                maxWidth: "500px",
              }}
            >
              {error}
            </p>
          )}
        </div>{" "}
        {/* end content zIndex wrapper */}
        {/* Bottom fade into obsidian */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "180px",
            background: "linear-gradient(to bottom, transparent, #0f1011)",
            zIndex: 2,
            pointerEvents: "none",
          }}
        />
      </div>{" "}
      {/* end hero */}
      {/* PLAYLIST SECTION */}
      {playlistId && (
        <div
          ref={playlistRef}
          style={{
            background: "#0f1011",
            padding: "80px 0",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            className="playlist-enter"
            style={{
              width: "90%",
              maxWidth: "700px",
              background: "var(--color-graphite)",
              borderRadius: "var(--radius-card)",
              padding: "40px 48px",
              boxShadow: "var(--shadow-xl)",
            }}
          >
            <p
              style={{
                ...label,
                color: "var(--color-mist)",
                margin: "0 0 12px 0",
              }}
            >
              Spotify Playlist
            </p>

            <h2
              style={{
                fontFamily: "'Playfair Display', Georgia, serif",
                fontSize: "38px",
                fontWeight: 400,
                color: "var(--color-bone)",
                margin: "0 0 8px 0",
                lineHeight: 1,
              }}
            >
              {playlistName}
            </h2>

            <p
              style={{
                fontFamily: "'Inter', sans-serif",
                fontSize: "14px",
                color: "var(--color-frost)",
                margin: "0 0 32px 0",
              }}
            >
              {trackCount} tracks
            </p>

            {/* Action buttons */}
            <div
              style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "32px",
              }}
            >
              <button className="pill-btn" onClick={loadTracks} style={pillBtn}>
                Show Tracks →
              </button>
              <button
                className="pill-btn"
                onClick={convertPlaylist}
                style={pillBtn}
              >
                Convert to YouTube →
              </button>
            </div>

            {/* Track list */}
            {showTracks && tracks.length > 0 && (
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  borderTop: "1px solid rgba(255,255,255,0.07)",
                  paddingTop: "24px",
                }}
              >
                {tracks.map((i, idx) => (
                  <li
                    key={idx}
                    style={{
                      display: "flex",
                      gap: "16px",
                      padding: "10px 0",
                      borderBottom: "1px solid rgba(255,255,255,0.05)",
                      alignItems: "flex-start",
                    }}
                  >
                    <span
                      style={{
                        ...label,
                        color: "var(--color-mist)",
                        width: "24px",
                        flexShrink: 0,
                        paddingTop: "2px",
                        fontSize: "10px",
                      }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <div
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "14px",
                          color: "var(--color-white)",
                          lineHeight: 1.4,
                        }}
                      >
                        {i.track?.name}
                      </div>
                      <div
                        style={{
                          fontFamily: "'Inter', sans-serif",
                          fontSize: "12px",
                          color: "var(--color-frost)",
                          marginTop: "2px",
                        }}
                      >
                        {i.track?.artists?.[0]?.name}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {/* Gradient bridge */}
      <div
        style={{
          height: "160px",
          background: "linear-gradient(to bottom, transparent, #0f1011)",
          marginTop: "-160px",
          position: "relative",
          zIndex: 2,
          pointerEvents: "none",
        }}
      />
      {/* HOW IT WORKS */}
      <div
        id="how"
        style={{
          background: "#0f1011",
          padding: "30px 0 120px",
          position: "relative",
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: "90%",
            maxWidth: "1100px",
            margin: "0 auto",
          }}
        >
          {/* Section label */}
          <p
            style={{
              ...label,
              color: "var(--color-mist)",
              margin: "0 0 20px 0",
            }}
          >
            How it Works
          </p>

          {/* Section heading */}
          <h2
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: "clamp(42px, 6vw, 80px)",
              fontWeight: 300,
              color: "var(--color-bone)",
              margin: "0 0 16px 0",
              lineHeight: 0.9,
            }}
          >
            Three steps.
          </h2>
          <p
            style={{
              fontFamily: "'Inter', sans-serif",
              fontSize: "18px",
              fontWeight: 300,
              color: "var(--color-frost)",
              margin: "0 0 80px 0",
              maxWidth: "420px",
              lineHeight: 1.5,
            }}
          >
            No Spotify account needed. Just connect YouTube, paste a playlist,
            and go.
          </p>

          {/* Step cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "16px",
            }}
          >
            {[
              {
                num: "01",
                accent: "var(--color-amethyst)",
                title: "Connect YouTube",
                body: "Click Login YouTube and authorise with your Google account. Your playlists will be created there.",
              },
              {
                num: "02",
                accent: "var(--color-orchid)",
                title: "Paste a Spotify URL",
                body: "Copy any public Spotify playlist link and paste it into the input. Works without a Spotify account.",
              },
              {
                num: "03",
                accent: "var(--color-cyan-spark)",
                title: "Convert",
                body: "Hit Convert to YouTube. We search each track on YouTube and build your playlist automatically.",
              },
            ].map((step) => (
              <div
                key={step.num}
                style={{
                  background: "var(--color-graphite)",
                  borderRadius: "var(--radius-card)",
                  padding: "36px 32px",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <p
                  style={{
                    ...label,
                    fontSize: "10px",
                    color: step.accent,
                    margin: "0 0 24px 0",
                  }}
                >
                  {step.num}
                </p>
                <h3
                  style={{
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: "24px",
                    fontWeight: 400,
                    color: "var(--color-bone)",
                    margin: "0 0 12px 0",
                    lineHeight: 1.1,
                  }}
                >
                  {step.title}
                </h3>
                <p
                  style={{
                    fontFamily: "'Inter', sans-serif",
                    fontSize: "14px",
                    color: "var(--color-frost)",
                    margin: 0,
                    lineHeight: 1.6,
                  }}
                >
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* FOOTER */}
      <footer
        style={{
          background: "var(--color-obsidian)",
          borderTop: "1px solid rgba(255,255,255,0.07)",
          padding: "60px 0 40px",
        }}
      >
        <div
          style={{
            width: "90%",
            maxWidth: "1100px",
            margin: "0 auto",
          }}
        >
          {/* Top row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: "40px",
              marginBottom: "60px",
            }}
          >
            {/* Brand */}
            <div style={{ maxWidth: "280px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "16px",
                }}
              >
                <img
                  src="/YoutoSpot.svg"
                  alt="logo"
                  style={{ width: "22px", height: "22px" }}
                />
                <span style={{ ...label, color: "var(--color-white)" }}>
                  YoutoSpot
                </span>
              </div>
              <p
                style={{
                  fontFamily: "'Inter', sans-serif",
                  fontSize: "14px",
                  color: "var(--color-frost)",
                  margin: 0,
                  lineHeight: 1.6,
                }}
              >
                Convert any public Spotify playlist into a YouTube playlist in
                seconds.
              </p>
            </div>

            {/* Links */}
            <div style={{ display: "flex", gap: "60px", flexWrap: "wrap" }}>
              <div>
                <p
                  style={{
                    ...label,
                    color: "var(--color-mist)",
                    margin: "0 0 16px 0",
                  }}
                >
                  Product
                </p>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <a
                    href="#how"
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "14px",
                      color: "var(--color-frost)",
                      textDecoration: "none",
                    }}
                  >
                    How it Works
                  </a>
                </div>
              </div>
              <div>
                <p
                  style={{
                    ...label,
                    color: "var(--color-mist)",
                    margin: "0 0 16px 0",
                  }}
                >
                  Connect
                </p>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <a
                    href="https://linktr.ee/sudhansumohanty"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      fontFamily: "'Inter', sans-serif",
                      fontSize: "14px",
                      color: "var(--color-frost)",
                      textDecoration: "none",
                    }}
                  >
                    Contact
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom row */}
          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.07)",
              paddingTop: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <p style={{ ...label, color: "var(--color-mist)", margin: 0 }}>
              © {new Date().getFullYear()} YoutoSpot
            </p>
            <p style={{ ...label, color: "var(--color-mist)", margin: 0 }}>
              Not affiliated with Spotify or YouTube
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
