// Clé YouTube Data API v3 : à définir dans un fichier .env (voir .env.example).
// Sans clé, la recherche YouTube est désactivée mais le reste du lecteur fonctionne.
export const YOUTUBE_API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY || '';

// Préfixe correct en local ('/') comme sur GitHub Pages ('/audio-player/')
export const asset = (name) => `${import.meta.env.BASE_URL}audio/${name}`;
