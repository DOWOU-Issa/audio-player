# 🎧 DJ Audio Player

[![React](https://img.shields.io/badge/React-19.1.0-61DAFB?logo=react)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-6.3.5-646CFF?logo=vite)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Un lecteur audio/vidéo professionnel avec extraction audio intégrée, recherche YouTube et visualiseur DJ animé.


##  Fonctionnalités

###  Lecture locale
- Charger un dossier complet de musique
- Sélectionner des fichiers audio/vidéo individuels
- **31 formats supportés** : MP3, WAV, MP4, AVI, MKV, FLAC, M4A, etc.

###  Recherche YouTube
- Recherche directe depuis l'application
- Résultats avec miniatures
- Lecture directement dans le lecteur

###  Extraction audio
- Extraire l'audio d'une vidéo lisible par le navigateur (30 minutes et 1 Go maximum)
- Conversion automatique en WAV
- Téléchargement du fichier extrait

###  Interface DJ
- Visualiseur des fréquences réelles du morceau
- Platine et playlist côte à côte, empilées sur mobile
- Contrôles complets : Play/Pause, Shuffle, Repeat
- Vitesse de lecture : 0.5x à 2x
- Curseur de volume dynamique

##  Installation

```bash
# Cloner le dépôt
git clone https://github.com/DOWOU-Issa/audio-player.git
cd audio-player

# Installer les dépendances
npm install

# Démarrer le serveur de développement
npm run dev
```

##  Configuration de la recherche YouTube

La recherche YouTube utilise l'API *YouTube Data API v3*. La clé n'est **jamais** écrite dans le code :

```bash
cp .env.example .env
# puis renseigner VITE_YOUTUBE_API_KEY=votre_clé dans .env
```

Sans clé, tout le reste du lecteur fonctionne (lecture locale, extraction audio, visualiseur) ; seule la recherche est désactivée, avec un message explicite.

##  Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production (dossier `dist/`) |
| `npm run lint` | Analyse ESLint |
| `npm run deploy` | Publication sur GitHub Pages |

##  Morceaux de démonstration

Les fichiers de `public/audio/` servent de playlist par défaut. Ils sont présents à titre de démonstration personnelle : les droits des morceaux appartiennent à leurs auteurs et interprètes. Pour une réutilisation, remplacez-les par vos propres fichiers (et mettez à jour la liste `defaultTracks` dans `src/AudioPlayer.jsx`).

##  Licence

Code sous licence [MIT](LICENSE). La licence ne couvre pas les morceaux de démonstration.
