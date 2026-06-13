import { generateRandomString, sha256 } from "./utils/pkce";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

const googleClientId = import.meta.env.VITE_YOUTUBE_CLIENT_ID;
const googleRedirectUri = import.meta.env.VITE_YOUTUBE_REDIRECT_URI;
const googleClientSecret = import.meta.env.VITE_YOUTUBE_CLIENT_SECRET;


export async function beginYouTubeLogin() {
  const verifier = generateRandomString();
  localStorage.setItem("youtube_verifier", verifier);

  const challenge = await sha256(verifier);

  const params = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: googleRedirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    code_challenge: challenge,
    code_challenge_method: "S256",
    scope: "https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl",
    state: "youtube"
  });

  window.location.href = `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function finishYouTubeLogin() {
  const code = new URLSearchParams(window.location.search).get("code");
  if (!code) return null;

  const verifier = localStorage.getItem("youtube_verifier");

const body = new URLSearchParams({
  client_id: googleClientId,
  client_secret: googleClientSecret,   // REQUIRED for Web OAuth clients
  grant_type: "authorization_code",
  code,
  redirect_uri: googleRedirectUri,
  code_verifier: verifier              // PKCE still works normally
});


  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });

  const data = await res.json();

  if (data.access_token) {
    localStorage.setItem("youtube_token", data.access_token);
  }
  if (data.refresh_token) {
    localStorage.setItem("youtube_refresh_token", data.refresh_token);
  }

  window.history.replaceState({}, document.title, "/");
  return data.access_token;
}

export async function refreshYouTubeToken() {
  const refreshToken = localStorage.getItem("youtube_refresh_token");
  if (!refreshToken) return null;

  const body = new URLSearchParams({
    client_id: googleClientId,
    client_secret: googleClientSecret,
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await res.json();
  if (data.access_token) {
    localStorage.setItem("youtube_token", data.access_token);
    return data.access_token;
  }
  return null;
}
