// Icônes en SVG : même rendu sur tous les appareils, contrairement aux emojis.
const PATHS = {
  play: <path d="M7 4.5v15l12.5-7.5z" />,
  pause: <path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" />,
  prev: <path d="M5 5h2.5v14H5zM19 5v14L8.5 12z" />,
  next: <path d="M16.5 5H19v14h-2.5zM5 5v14l10.5-7z" />,
  shuffle: <path className="line" d="M3 7h3.5l10 10H21M3 17h3.5l3-3M13.5 10l3-3H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" />,
  repeat: <path className="line" d="M4 11V9a2 2 0 0 1 2-2h13M16.5 4.5 19 7l-2.5 2.5M20 13v2a2 2 0 0 1-2 2H5M7.5 19.5 5 17l2.5-2.5" />,
  volume: <path className="line" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />,
  search: <path className="line" d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20" />,
  folder: <path className="line" d="M3.5 18.5v-13h6l2 2.5h9v10.5z" />,
  file: <path className="line" d="M6 3.5h8l4 4v13H6zM14 3.5v4h4" />,
  close: <path className="line" d="M6 6l12 12M18 6 6 18" />,
  download: <path className="line" d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />
};

const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>
);

export default Icon;
