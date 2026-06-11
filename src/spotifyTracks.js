export async function fetchPlaylistTracks(playlistId) {
  const token = localStorage.getItem("spotify_token");

  const res = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100&offset=0&fields=items(added_at,track(name,artists(name))),total`,
    {
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  const data = await res.json();

  // Sort by original Spotify order
  return data.items.sort(
    (a, b) => new Date(a.added_at) - new Date(b.added_at)
  );
}
