import { Crown, Flame, ShieldAlert, Trophy, Utensils, X } from 'lucide-react';
import { BADGE_DEFS } from '../game/progress';

interface BadgesModalProps {
  open: boolean;
  unlockedIds: string[];
  winStreak: number;
  bestStreak: number;
  bestScore: number;
  kitchenStars: number[];
  onClose: () => void;
}

function BadgeGlyph({ icon, unlocked }: { icon: string; unlocked: boolean }) {
  const cls = `w-5 h-5 ${unlocked ? 'text-[#2A211B]' : 'text-[#8B7A62]'}`;
  switch (icon) {
    case 'pan':
      return <Utensils className={cls} />;
    case 'dog':
      return <ShieldAlert className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    default:
      return <Trophy className={cls} />;
  }
}

export function BadgesModal({
  open,
  unlockedIds,
  winStreak,
  bestStreak,
  bestScore,
  kitchenStars,
  onClose,
}: BadgesModalProps) {
  if (!open) return null;
  const totalStars = kitchenStars.reduce((sum, s) => sum + s, 0);
  const maxStars = kitchenStars.length * 3;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#2A211B]/55"
      role="dialog"
      aria-modal="true"
      aria-label="Trophies and Badges"
    >
      <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl bg-[#FAF3E0] p-5 cartoon-outline flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#2A211B]">
              Trophies &amp; Medals
            </h2>
            <p className="text-xs font-bold text-[#6B4423]">
              Collect all 3 stars in every kitchen to become a Legend!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trophies"
            className="w-9 h-9 rounded-xl bg-[#EEDFB9] text-[#2A211B] flex items-center justify-center cartoon-btn cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary stat strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[#EEDFB9] p-2.5 border-2 border-[#2A211B] text-center">
            <div className="font-display text-xl font-bold text-[#2A211B] tabular-nums">
              {totalStars}/{maxStars}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Stars</div>
          </div>
          <div className="rounded-xl bg-[#EEDFB9] p-2.5 border-2 border-[#2A211B] text-center">
            <div className="font-display text-xl font-bold text-[#E23E28] tabular-nums">
              {winStreak}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">
              Streak (Best {bestStreak})
            </div>
          </div>
          <div className="rounded-xl bg-[#EEDFB9] p-2.5 border-2 border-[#2A211B] text-center">
            <div className="font-display text-xl font-bold text-[#2A211B] tabular-nums">
              {bestScore}
            </div>
            <div className="text-[10px] font-extrabold uppercase text-[#6B4423]">Best</div>
          </div>
        </div>

        {/* Badge list */}
        <div className="flex flex-col gap-2">
          {BADGE_DEFS.map((b) => {
            const unlocked = unlockedIds.includes(b.id);
            return (
              <div
                key={b.id}
                className={`flex items-center gap-3 rounded-2xl p-3 border-2 ${
                  unlocked
                    ? 'bg-[#FFF3BF] border-[#2A211B]'
                    : 'bg-[#EDE3CB] border-[#B9A785] opacity-75'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border-2 shrink-0 ${
                    unlocked
                      ? 'bg-[#F5B727] border-[#2A211B]'
                      : 'bg-[#DDD1B4] border-[#A89674]'
                  }`}
                >
                  <BadgeGlyph icon={b.icon} unlocked={unlocked} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-display text-sm font-bold text-[#2A211B]">
                    {b.title}
                  </div>
                  <div className="text-[11px] font-bold text-[#6B4423]">{b.hint}</div>
                </div>
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-lg shrink-0 ${
                    unlocked
                      ? 'bg-[#2A211B] text-[#FFE047]'
                      : 'bg-[#D6C7A4] text-[#6B5A45]'
                  }`}
                >
                  {unlocked ? 'Earned' : 'Locked'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
