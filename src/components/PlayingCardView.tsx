import {
  formatRankLabel,
  isRedSuit,
  type PlayingCard,
  SUIT_NAMES_VI,
  SUIT_SYMBOLS,
} from '../utils/tienLenEngine.ts';

export type PlayingCardSize = 'xs' | 'sm' | 'md' | 'lg';

interface PlayingCardViewProps {
  card?: PlayingCard;
  faceDown?: boolean;
  size?: PlayingCardSize;
  selected?: boolean;
  highlighted?: boolean;
  locked?: boolean;
  disabled?: boolean;
  badge?: string;
  onClick?: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerEnter?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  className?: string;
}

const SIZE_CLASSES: Record<PlayingCardSize, string> = {
  xs: 'w-9 h-[52px] text-[10px] rounded-md',
  sm: 'w-11 h-[64px] text-xs rounded-lg',
  md: 'w-[54px] h-[78px] sm:w-[60px] sm:h-[86px] text-sm rounded-xl',
  lg: 'w-[64px] h-[92px] sm:w-[70px] sm:h-[100px] text-base rounded-xl',
};

export function PlayingCardView({
  card,
  faceDown = false,
  size = 'md',
  selected = false,
  highlighted = false,
  locked = false,
  disabled = false,
  badge,
  onClick,
  onPointerDown,
  onPointerEnter,
  className = '',
}: PlayingCardViewProps) {
  const interactive = (Boolean(onClick) || Boolean(onPointerDown)) && !disabled;

  if (faceDown || !card) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} shrink-0 relative select-none border border-sky-200/40 bg-gradient-to-br from-sky-800 via-indigo-900 to-slate-900 shadow-md overflow-hidden ${className}`}
        aria-label="Lá bài úp"
      >
        <div className="absolute inset-1 rounded border border-white/25 bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.08)_0,rgba(255,255,255,0.08)_2px,transparent_2px,transparent_6px)]" />
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const rankLabel = formatRankLabel(card.rank);
  const suitSymbol = SUIT_SYMBOLS[card.suit];
  const colorClass = red ? 'text-rose-600' : 'text-slate-900';

  return (
    <button
      type="button"
      disabled={disabled || (!onClick && !onPointerDown)}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      aria-label={`${rankLabel} ${SUIT_NAMES_VI[card.suit]}${selected ? ' (đang chọn)' : ''}${locked ? ' (khóa trong phỏm)' : ''}`}
      data-card-id={card.id}
      className={`${SIZE_CLASSES[size]} shrink-0 relative select-none border bg-gradient-to-br from-white via-[#FDFDFB] to-[#EDF1F7] shadow-md transition-all duration-150 ${
        selected
          ? '-translate-y-3 border-amber-400 ring-2 ring-amber-400/80 shadow-xl z-20'
          : highlighted
          ? 'border-emerald-400 ring-2 ring-emerald-400/75 shadow-lg'
          : locked
          ? 'border-sky-400 ring-1 ring-sky-400/80'
          : 'border-slate-300/90 hover:border-slate-400'
      } ${
        interactive ? 'cursor-pointer active:scale-95 hover:-translate-y-1.5' : 'cursor-default'
      } ${disabled ? 'opacity-65' : ''} ${className}`}
    >
      {/* Top-left rank & suit */}
      <div className={`absolute top-1 left-1.5 flex flex-col items-center leading-none font-extrabold ${colorClass}`}>
        <span>{rankLabel}</span>
        <span className={size === 'xs' ? 'text-[9px]' : 'text-[11px]'}>{suitSymbol}</span>
      </div>

      {/* Center suit pip */}
      <div className={`absolute inset-0 flex items-center justify-center pointer-events-none ${colorClass}`}>
        <span className={size === 'xs' ? 'text-base' : size === 'sm' ? 'text-xl' : 'text-3xl'}>
          {suitSymbol}
        </span>
      </div>

      {/* Bottom-right mirrored corner */}
      {size !== 'xs' && (
        <div
          className={`absolute bottom-1 right-1.5 flex flex-col items-center leading-none font-extrabold rotate-180 opacity-80 ${colorClass}`}
        >
          <span>{rankLabel}</span>
          <span className="text-[11px]">{suitSymbol}</span>
        </div>
      )}

      {badge && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[8.5px] font-bold whitespace-nowrap shadow">
          {badge}
        </span>
      )}
    </button>
  );
}
