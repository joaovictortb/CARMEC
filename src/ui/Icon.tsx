import Svg, { Path } from 'react-native-svg';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  send: 'M5 12h13M13 6l6 6-6 6',
  chat: 'M5 6.5A2.5 2.5 0 017.5 4h9A2.5 2.5 0 0119 6.5v6a2.5 2.5 0 01-2.5 2.5H11l-4 3.5V15h-.5A2.5 2.5 0 014 12.5z',
  clock: 'M12 7v5l3 2M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17z',
  sliders: 'M5 8h9M18 8h1M5 16h1M10 16h9M14 6v4M6 14v4',
  slash: 'M6 18L18 6M12 4a8 8 0 100 16 8 8 0 000-16z',
} as const;

export function Icon({ name, size = 22, color = '#F1F3F5', stroke = 1.8 }: { name: keyof typeof PATHS; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path d={PATHS[name]} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
