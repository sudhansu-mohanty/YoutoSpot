export async function fetchUserPlaylists() {
    const token = localStorage.getItem("spotify_token");
    const res = await fetch("https://api.spotify.com/v1/me/playlists", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!res.ok) {
        throw new Error("Failed to fetch playlists");
    }

    return res.json();
}
