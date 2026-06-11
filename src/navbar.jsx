import React from "react";

const labelStyle = {
  fontSize: "11px",
  letterSpacing: "0.182em",
  textTransform: "uppercase",
  fontFamily: "'Inter', sans-serif",
  fontWeight: 400,
};

export default function Navbar({ ytConnected }) {
  return (
    <div style={{
      width: "100%",
      display: "flex",
      justifyContent: "center",
      position: "fixed",
      top: "20px",
      zIndex: 999,
      pointerEvents: "none",
    }}>
      <div style={{
        width: "90%",
        maxWidth: "1100px",
        background: "rgba(9,10,11,0.75)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        padding: "14px 24px",
        borderRadius: "30px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        border: "1px solid rgba(255,255,255,0.07)",
        pointerEvents: "all",
      }}>

        {/* LEFT — logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <img src="/YoutoSpot.svg" alt="logo" style={{ width: "22px", height: "22px" }} />
          <span style={{ ...labelStyle, color: "#ffffff" }}>YoutoSpot</span>
        </div>

        {/* CENTER */}
        <a href="#how" style={{
          ...labelStyle,
          textDecoration: "none",
          color: "var(--color-frost)",
        }}>
          How it Works
        </a>

        {/* RIGHT — YT status */}
        <div style={{
          ...labelStyle,
          color: ytConnected ? "var(--color-amethyst)" : "var(--color-mist)",
        }}>
          {ytConnected ? "YT Connected" : "YT Not Connected"}
        </div>

      </div>
    </div>
  );
}
