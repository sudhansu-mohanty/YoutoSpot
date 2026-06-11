import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function spotifyPlugin() {
  return {
    name: 'spotify-embed-proxy',
    configureServer(server) {
      server.middlewares.use('/api/spotify', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');

        const { searchParams } = new URL(req.url, 'http://localhost');
        const id = searchParams.get('id');

        if (!id) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ error: 'Missing playlist id' }));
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
            res.statusCode = embedRes.status;
            return res.end(JSON.stringify({ error: `Spotify returned ${embedRes.status}` }));
          }

          const html = await embedRes.text();

          const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
          if (!match) {
            return res.end(JSON.stringify({ error: 'Could not parse Spotify embed page' }));
          }

          const nextData = JSON.parse(match[1]);

          // Extract access token from multiple possible locations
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

          // If we have a token, use the Spotify API to get ALL tracks with pagination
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

            // If API was rate limited and returned nothing, fall through to embed fallback
            if (tracks.length > 0) {
              return res.end(JSON.stringify({ name: playlistName, total: tracks.length, tracks }));
            }
          }

          // Fallback: use embed trackList (capped at ~100)
          if (entity) {
            const tracks = (entity.trackList || [])
              .map(t => ({
                track: {
                  name: t.title || t.name || '',
                  artists: [{ name: t.subtitle || t.artist || '' }]
                }
              }))
              .filter(t => t.track.name);

            return res.end(JSON.stringify({ name: playlistName, total: tracks.length, tracks }));
          }

          res.end(JSON.stringify({
            error: 'Unknown data structure',
            debug: JSON.stringify(nextData?.props?.pageProps || {}).slice(0, 500)
          }));

        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), spotifyPlugin()],
  server: {
    port: 3000,
    host: "127.0.0.1"
  }
});
