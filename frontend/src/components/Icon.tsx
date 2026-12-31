const PATHS = {
  play: 'M7 4.5v15l12-7.5z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  first: 'M6 5h2v14H6zM19 5.5v13L9.5 12z',
  last: 'M16 5h2v14h-2zM5 5.5v13l9.5-6.5z',
  previous: 'M15 5.5v13L6 12z',
  next: 'M9 5.5v13l9-6.5z',
  close: 'M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z',
  film: 'M4 5h16v14H4zM6 7v2h2V7zm0 4v2h2v-2zm0 4v2h2v-2zm10-8v2h2V7zm0 4v2h2v-2zm0 4v2h2v-2zM10 7v10h4V7z',
  share: 'M12 3l5 5-1.4 1.4L13 6.8V15h-2V6.8L8.4 9.4 7 8zM5 13h2v6h10v-6h2v8H5z',
  settings:
    'M4 6h9.2a3 3 0 0 1 5.6 0H20v2h-1.2a3 3 0 0 1-5.6 0H4zm0 10h1.2a3 3 0 0 1 5.6 0H20v2h-9.2a3 3 0 0 1-5.6 0H4z',
  panel: 'M3 5h18v14H3zm2 2v10h9V7z',
  reset: 'M12 5V2L7.5 6 12 10V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
  focus: 'M4 4h5v2H6v3H4zm11 0h5v5h-2V6h-3zM4 15h2v3h3v2H4zm14 0h2v5h-5v-2h3zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  overview: 'M12 3 2 8.5 12 14l10-5.5zM4.2 12 2 13.2 12 18.8l10-5.6-2.2-1.2L12 16.4z',
  list: 'M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zM4 16h2v2H4zm4 0h12v2H8z',
  walk: 'M12 3l3 4h-2v4h4V9l4 3-4 3v-2h-4v4h2l-3 4-3-4h2v-4H7v2l-4-3 4-3v2h4V7H9z',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 13h2v2h-2zm1-10a3.6 3.6 0 0 1 1.5 6.9c-.4.2-.5.4-.5.8V15h-2v-1.4c0-1.2.6-2 1.6-2.5A1.6 1.6 0 1 0 10.4 9.600H8.400A3.6 3.600 0 0 1 12 6z',
  search: 'M10.500 4a6.500 6.500 0 0 1 5.200 10.400l4.300 4.300-1.300 1.300-4.300-4.300A6.500 6.500 0 1 1 10.500 4zm0 2a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9z',
  hall: 'M12 3 3 8v2h18V8zM5 11.500h2.500V18H5zm5.700 0h2.600V18h-2.600zm5.800 0H19V18h-2.500zM3 19.500h18v2H3z',
  exhibit: 'M7 3h10v9H7zm2 2v5h6V5zM8 13.500h8V19h2v2H6v-2h2z',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm-1 2.500h2v4l3 1.800-1 1.700-4-2.400z',
  up: 'M12 6l7 9H5z',
  down: 'M12 18 5 9h14z',
  left: 'M6 12l9-7v14z',
  right: 'M18 12 9 19V5z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} fillRule="evenodd" />
    </svg>
  );
}
