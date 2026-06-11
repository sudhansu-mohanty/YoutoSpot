// YouTube API Helper Functions 
export async function createYouTubePlaylist(title) {
  const token = localStorage.getItem("youtube_token");

  const res = await fetch(
    "https://www.googleapis.com/youtube/v3/playlists?part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        snippet: { title },
        status: { privacyStatus: "private" }
      })
    }
  );

  return res.json();
}

export async function searchYouTubeSong(query) {
  const token = localStorage.getItem("youtube_token");

  const res = await fetch(
    "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=1&q=" +
      encodeURIComponent(query),
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  const data = await res.json();

  return data.items?.[0]?.id?.videoId || null;
}
// SAFE INSERT FUNCTION
export async function safeAddVideo(playlistId, videoId) {
  const token = localStorage.getItem("youtube_token");
  const MAX_RETRIES = 5;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const res = await fetch(
      "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          snippet: {
            playlistId,
            resourceId: {
              kind: "youtube#video",
              videoId
            }
          }
        })
      }
    );

    if (res.status === 409) {
      await new Promise((r) => setTimeout(r, 300));
      continue;
    }

    if (!res.ok) {
      console.error("Insert failed:", await res.json());
      return null;
    }

    return await res.json();
  }

  console.error("Max retries reached for video:", videoId);
  return null;
}
