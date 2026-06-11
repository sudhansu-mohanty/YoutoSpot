const cache = {};

async function fetchSpotifyData(playlistId) {
  if (cache[playlistId]) return cache[playlistId];
  const res = await fetch(`/api/spotify?id=${playlistId}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error + (data.debug ? ` | debug: ${data.debug}` : ''));
  cache[playlistId] = data;
  return data;
}

export function extractPlaylistId(url) {
  const match = url.match(/playlist[/:]([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

export async function fetchPublicPlaylistInfo(playlistId) {
  const data = await fetchSpotifyData(playlistId);
  return { name: data.name, tracks: { total: data.total } };
}

export async function fetchPublicPlaylistTracks(playlistId) {
  const data = await fetchSpotifyData(playlistId);
  return data.tracks;
}
