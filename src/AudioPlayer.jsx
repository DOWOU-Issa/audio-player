import React, { useEffect, useRef, useState, useCallback } from 'react';
import './style.css';
import { YOUTUBE_API_KEY, asset } from './config.js';
import Icon from './Icon.jsx';

/* global YT */

// Default tracks (fallback).
// Hors du composant : recréée à chaque rendu, la liste relancerait le morceau depuis le début.
const defaultTracks = [
  { title: "Minimum ca", artist: "inconnu", src: asset("Minimum_ca.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "Agneterepopi", artist: "Coni", src: asset("Agnaterepopi.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "Motivation sport", artist: "Art", src: asset("motivation.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "HOTEL LOBBY COLORS SHOW", artist: "Quavo/Takeoff", src: asset("HOTEL_LOBBY.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "Graine de sablier", artist: "DAMSO", src: asset("Graine_de_sablier.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "Une ame pour deux", artist: "DAMSO", src: asset("Une_ame_pour_deux.mp3"), type: "audio", isExtracted: false, fileSize: null },
  { title: "Dieu ne ment jamais", artist: "DAMSO", src: asset("Dieu_ne_ment_jamais.mp3"), type: "audio", isExtracted: false, fileSize: null }
];

// L'API YouTube renvoie des titres encodés en HTML (&#39;, &amp;...) : on les décode en texte simple.
const decodeHtml = (text) =>
  new DOMParser().parseFromString(text, 'text/html').documentElement.textContent;

const AudioPlayer = () => {
  const audioRef = useRef(null);
  const canvasRef = useRef(null);
  const iframeRef = useRef(null);
  const analyserRef = useRef(null);
  const youTubeTimerRef = useRef(null);
  
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [repeat, setRepeat] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  
  // Local media files states
  const [localTracks, setLocalTracks] = useState([]);
  const [, setIsLocalMode] = useState(true);
  const [folderName, setFolderName] = useState('');
  const [, setCurrentMediaType] = useState('audio');
  const [extractingAudio, setExtractingAudio] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  
  // Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchError, setSearchError] = useState('');
  
  // YouTube mode states
  const [isYouTubeMode, setIsYouTubeMode] = useState(false);
  const [currentYouTubeId, setCurrentYouTubeId] = useState('');
  const [currentYouTubeTitle, setCurrentYouTubeTitle] = useState('');
  const [currentYouTubeArtist, setCurrentYouTubeArtist] = useState('');
  const [showYouTubePlayer, setShowYouTubePlayer] = useState(false);
  const [youTubePlayer, setYouTubePlayer] = useState(null);

  // Formats supportés
  const SUPPORTED_FORMATS = {
    audio: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'wma', 'opus', 'webm', '3gp'],
    video: ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm', 'm4v', 'mpg', 'mpeg', '3gp', 'ogv']
  };
  
  const ALL_SUPPORTED_EXTENSIONS = [...SUPPORTED_FORMATS.audio, ...SUPPORTED_FORMATS.video];

  const tracks = localTracks.length > 0 ? localTracks : defaultTracks;

  const formatTime = (time) => {
    if (isNaN(time) || !time || time === Infinity) return '00:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Formater la taille du fichier
  const formatFileSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' o';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko';
    return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
  };

  // Détecter le type de média
  const detectMediaType = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    if (SUPPORTED_FORMATS.video.includes(ext)) return 'video';
    return 'audio';
  };

  // Extraire l'audio d'une vidéo - VERSION SIMPLIFIÉE ET FONCTIONNELLE
  const extractAudioFromVideo = async (videoFile, track) => {
    return new Promise((resolve, reject) => {
      setExtractingAudio(true);
      setExtractProgress(0);
      
      const video = document.createElement('video');
      video.src = URL.createObjectURL(videoFile);
      video.crossOrigin = 'anonymous';
      video.preload = 'metadata';
      
      let mediaRecorder = null;
      let chunks = [];
      let progressInterval = null;
      let timeoutId = null;
      
      video.onloadedmetadata = () => {
        const duration = video.duration;
        
        // Créer un contexte audio
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const source = audioContext.createMediaElementSource(video);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);
        
        // Configurer le MediaRecorder pour capturer l'audio
        mediaRecorder = new MediaRecorder(destination.stream, {
          mimeType: MediaRecorder.isTypeSupported('audio/mp3') ? 'audio/mp3' : 'audio/webm'
        });
        
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            chunks.push(e.data);
          }
        };
        
        mediaRecorder.onstop = () => {
          // Nettoyer les timers et intervalles
          if (progressInterval) clearInterval(progressInterval);
          if (timeoutId) clearTimeout(timeoutId);
          
          // Créer le blob audio
          const mimeType = MediaRecorder.isTypeSupported('audio/mp3') ? 'audio/mp3' : 'audio/webm';
          const audioBlob = new Blob(chunks, { type: mimeType });
          const audioUrl = URL.createObjectURL(audioBlob);
          
          // Nettoyer
          URL.revokeObjectURL(video.src);
          audioContext.close();
          
          resolve({
            title: track.title,
            artist: track.artist,
            src: audioUrl,
            blob: audioBlob,
            type: 'audio',
            isExtracted: true,
            originalFile: videoFile,
            fileSize: audioBlob.size
          });
          
          setExtractingAudio(false);
          setExtractProgress(0);
        };
        
        // Démarrer l'enregistrement
        mediaRecorder.start(1000); // Collecter des chunks toutes les secondes
        
        // Jouer la vidéo (mute pour ne pas entendre)
        video.muted = true;
        video.play();
        
        // Mettre à jour la progression
        progressInterval = setInterval(() => {
          if (video.currentTime) {
            const percent = (video.currentTime / duration) * 100;
            setExtractProgress(Math.min(percent, 100));
          }
        }, 100);
        
        // Arrêter l'enregistrement après la durée de la vidéo
        timeoutId = setTimeout(() => {
          if (mediaRecorder && mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
          }
          video.pause();
          video.currentTime = 0;
        }, duration * 1000);
      };
      
      video.onerror = () => {
        if (progressInterval) clearInterval(progressInterval);
        if (timeoutId) clearTimeout(timeoutId);
        setExtractingAudio(false);
        reject(new Error('Error loading video'));
      };
    });
  };

  // Extraire l'audio pour un fichier vidéo
  const handleExtractAudio = async (trackIndex) => {
    const track = localTracks[trackIndex];
    if (track.type !== 'video' || track.isExtracted) return;
    
    try {
      const extractedTrack = await extractAudioFromVideo(track.file, track);
      
      // Ajouter la piste extraite à la playlist
      const newTracks = [...localTracks];
      newTracks.splice(trackIndex + 1, 0, extractedTrack);
      setLocalTracks(newTracks);
      
      // Demander le téléchargement
      const userConfirmed = window.confirm(
        `Audio extrait.\n\n${track.title}\nTaille : ${formatFileSize(extractedTrack.fileSize)}\n\nLe télécharger ?`
      );
      
      if (userConfirmed) {
        const a = document.createElement('a');
        a.href = extractedTrack.src;
        a.download = `${track.title}_extracted_audio.mp3`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Extraction error:', error);
      alert("L'extraction a échoué. Réessayez avec un autre fichier.");
      setExtractingAudio(false);
      setExtractProgress(0);
    }
  };

  // Télécharger une piste existante
  const handleDownloadTrack = (track) => {
    if (track.src) {
      const a = document.createElement('a');
      a.href = track.src;
      a.download = `${track.title}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      alert('Ce morceau ne peut pas être téléchargé.');
    }
  };

  // Fonction pour charger un dossier de médias
  const handleFolderSelect = async () => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.webkitdirectory = true;
      input.directory = true;
      input.multiple = true;
      
      input.onchange = async (e) => {
        const files = Array.from(e.target.files);
        const mediaFiles = files.filter(file => {
          const ext = file.name.split('.').pop().toLowerCase();
          return ALL_SUPPORTED_EXTENSIONS.includes(ext);
        });
        
        if (mediaFiles.length === 0) {
          alert(`Aucun fichier compatible dans ce dossier.\n\nFormats acceptés :\nAudio : ${SUPPORTED_FORMATS.audio.join(', ')}\nVidéo : ${SUPPORTED_FORMATS.video.join(', ')}`);
          return;
        }
        
        const newTracks = mediaFiles.map((file, index) => {
          const mediaType = detectMediaType(file.name);
          return {
            id: index,
            title: file.name.replace(/\.[^/.]+$/, ""),
            artist: mediaType === 'video' ? "Fichier vidéo" : "Fichier audio",
            src: URL.createObjectURL(file),
            file: file,
            type: mediaType,
            isExtracted: false,
            fileSize: file.size
          };
        });
        
        setLocalTracks(newTracks);
        setCurrentTrackIndex(0);
        setIsLocalMode(true);
        setIsYouTubeMode(false);
        setShowYouTubePlayer(false);
        setCurrentMediaType(newTracks[0]?.type || 'audio');
        setFolderName(mediaFiles[0]?.webkitRelativePath?.split('/')[0] || 'Dossier choisi');
        
        if (audioRef.current && newTracks[0]) {
          audioRef.current.src = newTracks[0].src;
          audioRef.current.load();
        }
      };
      
      input.click();
    } catch (error) {
      console.error('Error selecting folder:', error);
      alert("Le dossier n'a pas pu être ouvert. Réessayez.");
    }
  };

  // Fonction pour charger des fichiers individuels
  const handleFileSelect = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ALL_SUPPORTED_EXTENSIONS.map(ext => `.${ext}`).join(',');
    input.multiple = true;
    
    input.onchange = async (e) => {
      const files = Array.from(e.target.files);
      const mediaFiles = files.filter(file => {
        const ext = file.name.split('.').pop().toLowerCase();
        return ALL_SUPPORTED_EXTENSIONS.includes(ext);
      });
      
      if (mediaFiles.length === 0) {
        alert(`Choisissez des fichiers compatibles.\n\nFormats acceptés :\nAudio : ${SUPPORTED_FORMATS.audio.join(', ')}\nVidéo : ${SUPPORTED_FORMATS.video.join(', ')}`);
        return;
      }
      
      const newTracks = mediaFiles.map((file, index) => {
        const mediaType = detectMediaType(file.name);
        return {
          id: index,
          title: file.name.replace(/\.[^/.]+$/, ""),
          artist: mediaType === 'video' ? "Fichier vidéo" : "Fichier audio",
          src: URL.createObjectURL(file),
          file: file,
          type: mediaType,
          isExtracted: false,
          fileSize: file.size
        };
      });
      
      setLocalTracks(newTracks);
      setCurrentTrackIndex(0);
      setIsLocalMode(true);
      setIsYouTubeMode(false);
      setShowYouTubePlayer(false);
      setCurrentMediaType(newTracks[0]?.type || 'audio');
      setFolderName(`${mediaFiles.length} fichier${mediaFiles.length > 1 ? 's' : ''}`);
      
      if (audioRef.current && newTracks[0]) {
        audioRef.current.src = newTracks[0].src;
        audioRef.current.load();
      }
    };
    
    input.click();
  };

  // Nettoyer les URLs
  useEffect(() => {
    return () => {
      localTracks.forEach(track => {
        if (track.src && track.src.startsWith('blob:')) {
          URL.revokeObjectURL(track.src);
        }
      });
    };
  }, [localTracks]);

  const nextTrack = useCallback(() => {
    if (isYouTubeMode) return;
    if (shuffle) {
      const randomIndex = Math.floor(Math.random() * tracks.length);
      setCurrentTrackIndex(randomIndex);
      setCurrentMediaType(tracks[randomIndex]?.type || 'audio');
    } else {
      const newIndex = (currentTrackIndex + 1 < tracks.length ? currentTrackIndex + 1 : 0);
      setCurrentTrackIndex(newIndex);
      setCurrentMediaType(tracks[newIndex]?.type || 'audio');
    }
  }, [shuffle, tracks.length, isYouTubeMode, currentTrackIndex]);

  const prevTrack = useCallback(() => {
    if (isYouTubeMode) return;
    const newIndex = (currentTrackIndex - 1 >= 0 ? currentTrackIndex - 1 : tracks.length - 1);
    setCurrentTrackIndex(newIndex);
    setCurrentMediaType(tracks[newIndex]?.type || 'audio');
  }, [tracks.length, isYouTubeMode, currentTrackIndex]);

  const togglePlay = () => {
    if (isYouTubeMode && youTubePlayer) {
      if (isPlaying) {
        youTubePlayer.pauseVideo();
        setIsPlaying(false);
      } else {
        youTubePlayer.playVideo();
        setIsPlaying(true);
      }
    } else if (!isYouTubeMode && audioRef.current) {
      const audio = audioRef.current;
      if (audio.paused) {
        audio.play().catch(() => {});
        setIsPlaying(true);
      } else {
        audio.pause();
        setIsPlaying(false);
      }
    }
  };

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (isYouTubeMode && youTubePlayer) {
      youTubePlayer.setVolume(newVolume * 100);
    } else if (!isYouTubeMode && audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  const handlePlaybackRateChange = (e) => {
    const rate = parseFloat(e.target.value);
    setPlaybackRate(rate);
    if (isYouTubeMode && youTubePlayer) {
      youTubePlayer.setPlaybackRate(rate);
    } else if (!isYouTubeMode && audioRef.current) {
      // defaultPlaybackRate conserve la vitesse au changement de morceau
      audioRef.current.defaultPlaybackRate = rate;
      audioRef.current.playbackRate = rate;
    }
  };

  const closeYouTubePlayer = () => {
    clearInterval(youTubeTimerRef.current);
    if (youTubePlayer) {
      try {
        youTubePlayer.stopVideo();
        youTubePlayer.destroy();
      } catch { /* ignoré : lecture déjà arrêtée */ }
    }
    setShowYouTubePlayer(false);
    setIsYouTubeMode(false);
    setIsPlaying(false);
    setCurrentYouTubeId('');
    setYouTubePlayer(null);
    setProgress(0);
    setCurrentTime(0);
  };

  // Clic dans la playlist : lance le morceau, ou met en pause celui qui joue déjà
  const playTrack = (index) => {
    if (!isYouTubeMode && index === currentTrackIndex) {
      togglePlay();
      return;
    }
    if (isYouTubeMode) closeYouTubePlayer();
    setCurrentTrackIndex(index);
    setCurrentMediaType(tracks[index]?.type || 'audio');
    setIsPlaying(true);
  };

  const searchYouTubeMusic = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    if (!YOUTUBE_API_KEY) {
      setSearchError('Recherche YouTube indisponible : aucune clé API configurée (voir .env.example).');
      setShowSearchResults(true);
      return;
    }

    setIsSearching(true);
    setSearchError('');
    setShowSearchResults(true);

    try {
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=8&q=${encodeURIComponent(searchQuery + " music")}&type=video&key=${YOUTUBE_API_KEY}`
      );
      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error.message);
      }
      
      if (data.items && data.items.length > 0) {
        setSearchResults(data.items.map((item) => ({
          ...item,
          snippet: {
            ...item.snippet,
            title: decodeHtml(item.snippet.title),
            channelTitle: decodeHtml(item.snippet.channelTitle)
          }
        })));
      } else {
        setSearchError('Aucun résultat. Essayez un autre titre ou un autre artiste.');
        setSearchResults([]);
      }
    } catch (err) {
      console.error('Search error:', err);
      setSearchError('La recherche YouTube a échoué. Vérifiez la clé API et son quota.');
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const playYouTubeTrack = (videoId, title, channelTitle) => {
    audioRef.current?.pause();
    // Une vidéo est déjà ouverte : on réutilise son lecteur
    if (youTubePlayer) youTubePlayer.loadVideoById(videoId);

    setCurrentYouTubeTitle(title);
    setCurrentYouTubeArtist(channelTitle);
    setCurrentYouTubeId(videoId);
    setIsYouTubeMode(true);
    setShowYouTubePlayer(true);
    setIsLocalMode(false);
    setProgress(0);
    setCurrentTime(0);
    setShowSearchResults(false);
    setSearchQuery('');
  };

  const onYouTubePlayerReady = (event) => {
    const player = event.target;
    setYouTubePlayer(player);
    player.setVolume(volume * 100);
    player.setPlaybackRate(playbackRate);
    
    const dur = player.getDuration();
    setDuration(dur);
    
    clearInterval(youTubeTimerRef.current);
    youTubeTimerRef.current = setInterval(() => {
      if (player && player.getCurrentTime) {
        const current = player.getCurrentTime();
        const dur = player.getDuration();
        if (current && dur) {
          setDuration(dur);
          setCurrentTime(current);
          setProgress((current / dur) * 100);
        }
      }
    }, 500);
    
    player.addEventListener('onStateChange', (e) => {
      if (e.data === YT.PlayerState.PLAYING) {
        setIsPlaying(true);
      } else if (e.data === YT.PlayerState.PAUSED) {
        setIsPlaying(false);
      } else if (e.data === YT.PlayerState.ENDED) {
        setIsPlaying(false);
        setProgress(0);
        setCurrentTime(0);
      }
    });
    
    player.playVideo();
  };

  const handleSeek = (e) => {
    if (!duration) return;
    const percent = parseFloat(e.target.value);
    const newTime = (percent / 100) * duration;
    if (isYouTubeMode) youTubePlayer?.seekTo(newTime, true);
    else if (audioRef.current) audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    setProgress(percent);
  };

  // Branche l'analyse du son sur le lecteur (le navigateur exige un premier clic avant)
  const connectAnalyser = () => {
    if (!analyserRef.current) {
      const context = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;
      analyser.minDecibels = -85;
      analyser.maxDecibels = -12;
      context.createMediaElementSource(audioRef.current).connect(analyser);
      analyser.connect(context.destination);
      analyserRef.current = analyser;
    }
    analyserRef.current.context.resume();
  };

  useEffect(() => {
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }
    window.onYouTubeIframeAPIReady = () => {};
  }, []);

  useEffect(() => {
    if (showYouTubePlayer && currentYouTubeId && window.YT && window.YT.Player && iframeRef.current) {
      setTimeout(() => {
        if (iframeRef.current && !youTubePlayer) {
          new window.YT.Player(iframeRef.current, {
            videoId: currentYouTubeId,
            playerVars: {
              autoplay: 1,
              controls: 1,
              modestbranding: 1,
              rel: 0,
              showinfo: 0
            },
            events: {
              onReady: onYouTubePlayerReady
            }
          });
        }
      }, 100);
    }
  }, [showYouTubePlayer, currentYouTubeId]);

  useEffect(() => {
    if (!isYouTubeMode && audioRef.current && tracks[currentTrackIndex]) {
      const audio = audioRef.current;
      audio.src = tracks[currentTrackIndex].src;
      audio.load();
      if (isPlaying) {
        audio.play().catch(() => {});
      }
    }
  }, [currentTrackIndex, isYouTubeMode, tracks]);

  useEffect(() => {
    if (!isYouTubeMode) {
      const audio = audioRef.current;
      if (!audio) return;

      const updateProgress = () => {
        if (audio.duration && !isNaN(audio.duration)) {
          setCurrentTime(audio.currentTime);
          setProgress((audio.currentTime / audio.duration) * 100);
        }
      };
      
      const setAudioDuration = () => {
        if (audio.duration && !isNaN(audio.duration)) {
          setDuration(audio.duration);
        }
      };
      
      const handleTrackEnd = () => {
        if (repeat) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        } else {
          nextTrack();
        }
      };
      
      const handlePlay = () => {
        connectAnalyser();
        setIsPlaying(true);
      };
      // En fin de morceau, le navigateur émet aussi « pause » : on l'ignore pour enchaîner sur le suivant.
      const handlePause = () => {
        if (!audio.ended) setIsPlaying(false);
      };

      audio.addEventListener('timeupdate', updateProgress);
      audio.addEventListener('loadedmetadata', setAudioDuration);
      audio.addEventListener('ended', handleTrackEnd);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);
      audio.volume = volume;

      return () => {
        audio.removeEventListener('timeupdate', updateProgress);
        audio.removeEventListener('loadedmetadata', setAudioDuration);
        audio.removeEventListener('ended', handleTrackEnd);
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
      };
    }
  }, [isYouTubeMode, repeat, nextTrack, volume, tracks, currentTrackIndex]);

  // Visualiseur : dessine les fréquences réelles du morceau en cours
  useEffect(() => {
    if (isYouTubeMode) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const barCount = 56;
    const levels = new Array(barCount).fill(0);
    const bins = new Uint8Array(1024);
    let frame = null;

    const draw = () => {
      const { width, height } = canvas;
      if (isPlaying && analyserRef.current) analyserRef.current.getByteFrequencyData(bins);
      else bins.fill(0);

      ctx.clearRect(0, 0, width, height);
      const step = width / barCount;
      let moving = false;
      for (let i = 0; i < barCount; i++) {
        // Échelle logarithmique : graves à gauche, aigus à droite
        const from = Math.floor(2 * Math.pow(350, i / barCount));
        const to = Math.max(from + 1, Math.floor(2 * Math.pow(350, (i + 1) / barCount)));
        let peak = 0;
        for (let b = from; b < to; b++) peak = Math.max(peak, bins[b]);
        levels[i] = Math.max(peak / 255, levels[i] - 0.03);
        if (levels[i] > 0) moving = true;
        const barHeight = Math.max(4, levels[i] * height);
        ctx.fillStyle = levels[i] > 0.8 ? '#ff5fa8' : '#41d3f5';
        ctx.fillRect(i * step, height - barHeight, step - 6, barHeight);
      }
      if (isPlaying || moving) frame = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, isYouTubeMode]);

  const currentTitle = isYouTubeMode ? currentYouTubeTitle : (tracks[currentTrackIndex]?.title || "");
  const currentArtist = isYouTubeMode ? currentYouTubeArtist : (tracks[currentTrackIndex]?.artist || "");
  const showResults = showSearchResults && (isSearching || searchError || searchResults.length > 0);

  return (
    <div className="app">
      <main className="deck">
        <div className="screen">
          <canvas ref={canvasRef} width={1120} height={360} className="visualizer" hidden={isYouTubeMode} aria-hidden="true" />
          {showYouTubePlayer && (
            <div className="video">
              <div ref={iframeRef}></div>
            </div>
          )}
        </div>

        <div className="now">
          <div className="now-text">
            <h1>{currentTitle}</h1>
            <p>{currentArtist}</p>
          </div>
          {isYouTubeMode && (
            <button className="btn" onClick={closeYouTubePlayer}>
              <Icon name="close" /> Fermer la vidéo
            </button>
          )}
        </div>

        <audio ref={audioRef} />

        <div className="seek">
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress || 0}
            onChange={handleSeek}
            style={{ '--fill': `${progress || 0}%` }}
            aria-label="Position dans le morceau"
            aria-valuetext={`${formatTime(currentTime)} sur ${formatTime(duration)}`}
          />
          <div className="times">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="controls">
          <button className={`round ${shuffle ? 'on' : ''}`} onClick={() => setShuffle(!shuffle)} disabled={isYouTubeMode} aria-pressed={shuffle} aria-label="Lecture aléatoire" title="Lecture aléatoire">
            <Icon name="shuffle" />
          </button>
          <button className="round" onClick={prevTrack} disabled={isYouTubeMode} aria-label="Morceau précédent" title="Morceau précédent">
            <Icon name="prev" />
          </button>
          <button className="round play-btn" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Lecture'} title={isPlaying ? 'Pause' : 'Lecture'}>
            <Icon name={isPlaying ? 'pause' : 'play'} />
          </button>
          <button className="round" onClick={nextTrack} disabled={isYouTubeMode} aria-label="Morceau suivant" title="Morceau suivant">
            <Icon name="next" />
          </button>
          <button className={`round ${repeat ? 'on' : ''}`} onClick={() => setRepeat(!repeat)} disabled={isYouTubeMode} aria-pressed={repeat} aria-label="Répéter le morceau" title="Répéter le morceau">
            <Icon name="repeat" />
          </button>
        </div>

        <div className="settings">
          <label className="volume">
            <Icon name="volume" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={handleVolumeChange}
              style={{ '--fill': `${volume * 100}%` }}
              aria-label="Volume"
            />
          </label>
          <label className="speed">
            Vitesse
            <select value={playbackRate} onChange={handlePlaybackRateChange}>
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                <option key={rate} value={rate}>{String(rate).replace('.', ',')}×</option>
              ))}
            </select>
          </label>
        </div>
      </main>

      <section className="library" aria-label="Bibliothèque">
        <form onSubmit={searchYouTubeMusic} className="search">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Artiste ou titre sur YouTube"
            aria-label="Rechercher sur YouTube"
          />
          <button type="submit" className="btn primary" disabled={isSearching}>
            <Icon name="search" /> Rechercher
          </button>
        </form>

        {showResults ? (
          <>
            <div className="list-head">
              <h2>Résultats YouTube</h2>
              <button className="btn" onClick={() => { setShowSearchResults(false); setSearchError(''); }}>
                Retour à la playlist
              </button>
            </div>
            {isSearching && <p className="notice" role="status">Recherche en cours…</p>}
            {searchError && <p className="notice error" role="alert">{searchError}</p>}
            {!isSearching && (
              <ul className="list">
                {searchResults.map((item, idx) => (
                  <li key={item.id.videoId || idx}>
                    <button className="row" onClick={() => playYouTubeTrack(item.id.videoId, item.snippet.title, item.snippet.channelTitle)}>
                      <img src={item.snippet.thumbnails.default.url} alt="" width="64" height="48" />
                      <span className="row-text">
                        <span className="row-title">{item.snippet.title}</span>
                        <span className="row-sub">{item.snippet.channelTitle}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <div className="list-head">
              <h2>{localTracks.length > 0 ? folderName : 'Playlist'}</h2>
              <div className="open">
                <button className="btn" onClick={handleFolderSelect}><Icon name="folder" /> Dossier</button>
                <button className="btn" onClick={handleFileSelect}><Icon name="file" /> Fichiers</button>
              </div>
            </div>

            {extractingAudio && (
              <div className="notice" role="status">
                Extraction de l'audio : {Math.round(extractProgress)} %
                <progress max="100" value={extractProgress}></progress>
              </div>
            )}

            <ul className="list">
              {tracks.map((track, index) => {
                const active = !isYouTubeMode && index === currentTrackIndex;
                return (
                  <li key={track.src} className={active ? 'active' : ''}>
                    <button className="row" onClick={() => playTrack(index)} aria-current={active ? 'true' : undefined}>
                      <span className="row-icon"><Icon name={active && isPlaying ? 'pause' : 'play'} /></span>
                      <span className="row-text">
                        <span className="row-title">{track.title}</span>
                        <span className="row-sub">
                          {track.isExtracted ? 'Audio extrait' : track.artist}
                          {track.fileSize ? `, ${formatFileSize(track.fileSize)}` : ''}
                        </span>
                      </span>
                    </button>
                    {track.type === 'video' && !track.isExtracted && (
                      <button className="btn" onClick={() => handleExtractAudio(index)} disabled={extractingAudio}>
                        Extraire l'audio
                      </button>
                    )}
                    {track.isExtracted && (
                      <button className="btn" onClick={() => handleDownloadTrack(track)}>
                        <Icon name="download" /> Télécharger
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};

export default AudioPlayer;
