export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  const { id } = req.query;

  if (!id) {
    return res.status(400).json({ error: 'Missing playlist id' });
  }

  try {
    const embedRes = await fetch(`https://open.spotify.com/embed/playlist/${id}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Referer': 'https://open.spotify.com/',
      }
    });

    if (!embedRes.ok) {
      return res.status(embedRes.status).json({ error: `Spotify returned ${embedRes.status}` });
    }

    const html = await embedRes.text();

    const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!match) {
      return res.status(500).json({ error: 'Could not parse Spotify embed page' });
    }

    const nextData = JSON.parse(match[1]);

    let accessToken =
      nextData?.props?.pageProps?.accessToken ||
      nextData?.props?.pageProps?.state?.session?.accessToken ||
      nextData?.props?.pageProps?.state?.data?.accessToken;

    if (!accessToken) {
      const tokenMatch = html.match(/"accessToken"\s*:\s*"([^"]+)"/);
      if (tokenMatch) accessToken = tokenMatch[1];
    }

    const entity = nextData?.props?.pageProps?.state?.data?.entity;
    const playlistName = entity?.name || 'Unknown Playlist';

    if (accessToken) {
      const allTracks = [];
      let offset = 0;
      const limit = 100;

      while (true) {
        const tracksRes = await fetch(
          `https://api.spotify.com/v1/playlists/${id}/tracks?limit=${limit}&offset=${offset}&fields=items(track(name,artists(name))),total`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        if (!tracksRes.ok) break;

        const tracksData = await tracksRes.json();
        if (tracksData.error || !tracksData.items) break;

        allTracks.push(...tracksData.items);
        if (allTracks.length >= tracksData.total || tracksData.items.length < limit) break;
        offset += limit;
      }

      const tracks = allTracks
        .filter(i => i.track?.name)
        .map(i => ({
          track: {
            name: i.track.name,
            artists: i.track.artists?.map(a => ({ name: a.name })) || []
          }
        }));

      if (tracks.length > 0) {
        return res.status(200).json({ name: playlistName, total: tracks.length, tracks });
      }
    }

    // Fallback: embed trackList
    if (entity) {
      const tracks = (entity.trackList || [])
        .map(t => ({
          track: {
            name: t.title || t.name || '',
            artists: [{ name: t.subtitle || t.artist || '' }]
          }
        }))
        .filter(t => t.track.name);

      return res.status(200).json({ name: playlistName, total: tracks.length, tracks });
    }

    return res.status(500).json({
      error: 'Unknown data structure',
      debug: JSON.stringify(nextData?.props?.pageProps || {}).slice(0, 500)
    });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
