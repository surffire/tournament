import React from 'react';

export type AppView = 'setup' | 'matches' | 'standings' | 'matrix' | 'winner';

interface HeaderProps {
  activeView: AppView;
  hasTournament: boolean;
  isCompleted: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  hasTournament,
  isCompleted,
  onNavigate,
  onPrimaryAction,
}) => {
  const navItems: { id: AppView; label: string; disabled?: boolean }[] = [
    { id: 'setup', label: 'Setup' },
    { id: 'matches', label: 'Matches', disabled: !hasTournament },
    { id: 'standings', label: 'Standings', disabled: !hasTournament },
    { id: 'matrix', label: 'Partners', disabled: !hasTournament },
  ];

  const primaryLabel = !hasTournament
    ? 'New Event'
    : isCompleted
      ? 'View Podium'
      : 'Crown Winner';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#DCE2EC] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(hasTournament ? 'matches' : 'setup')}
          className="font-display text-2xl font-extrabold tracking-wide uppercase text-[#0B1F3A] whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#164194] rounded-md"
        >
          Court Grid
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#164194] ${
                  isActive
                    ? 'border-[#164194] text-[#0B1F3A]'
                    : 'border-transparent text-[#475569] hover:text-[#164194] hover:border-[#DCE2EC]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#164194] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#164194] focus-visible:ring-offset-2"
          >
            {primaryLabel}
          </button>
        </div>
      </div>

      {/* Mobile compact single-row tab strip */}
      {hasTournament && (
        <nav
          className="md:hidden border-t border-[#DCE2EC] px-3 flex items-center justify-around bg-white"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`min-h-[44px] px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#164194] text-[#0B1F3A]'
                    : 'border-transparent text-[#475569]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
