// Extrait la piste son d'une vidéo : le navigateur décode le fichier, puis on l'écrit en WAV.

const SAMPLE_RATE = 44100;
// Le son décodé tient entièrement en mémoire (environ 20 Mo par minute)
const MAX_MINUTES = 30;
const MAX_BYTES = 1024 ** 3;

const readDuration = (url) =>
  new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => resolve(video.duration);
    video.onerror = () => reject(new Error('Ce format de vidéo n\'est pas lisible par votre navigateur.'));
    video.src = url;
  });

const encodeWav = (audio) => {
  const channels = Array.from({ length: Math.min(audio.numberOfChannels, 2) }, (_, i) => audio.getChannelData(i));
  const blockAlign = channels.length * 2;
  const dataSize = audio.length * blockAlign;
  const view = new DataView(new ArrayBuffer(44));
  const text = (offset, value) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));

  text(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels.length, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16 bits
  text(36, 'data');
  view.setUint32(40, dataSize, true);

  const samples = new Int16Array(audio.length * channels.length);
  channels.forEach((data, channel) => {
    for (let i = 0; i < data.length; i++) {
      samples[i * channels.length + channel] = Math.max(-1, Math.min(1, data[i])) * 32767;
    }
  });

  return new Blob([view, samples], { type: 'audio/wav' });
};

export const extractAudio = async (file, url) => {
  const duration = await readDuration(url);
  if (file.size > MAX_BYTES || (Number.isFinite(duration) && duration > MAX_MINUTES * 60)) {
    throw new Error(`Vidéo trop longue : l'extraction est limitée à ${MAX_MINUTES} minutes et 1 Go.`);
  }

  const context = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  let audio;
  try {
    audio = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error('Aucune piste son lisible dans cette vidéo.');
  }
  return encodeWav(audio);
};
