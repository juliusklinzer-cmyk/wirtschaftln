import { Flame } from '@phosphor-icons/react/dist/ssr/Flame';

/** Die Serien-Flamme als Icon (kein Emoji): steht vor der laufenden Serie und vor jedem Serien-Rekord. */
export function SerienFlamme({ size = 14 }: { size?: number }) {
  return <Flame size={size} weight="fill" color="#E8833A" aria-hidden style={{ flex: 'none', verticalAlign: '-0.14em' }} />;
}
