import { useRef } from "react";

export interface ResultTab {
  id: string;
  label: string;
}

interface ResultTabsProps {
  tabs: ResultTab[];
  activeId: string;
  onChange: (id: string) => void;
  label: string;
}

// Sticky pill tab bar for chart results, so each section is one tap away
// instead of one long scroll; it sticks just below the site navbar.
export function ResultTabs({ tabs, activeId, onChange, label }: ResultTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Arrow keys move between tabs like a native tablist, wrapping at the ends.
  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === activeId);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    onChange(next.id);
    listRef.current
      ?.querySelector<HTMLButtonElement>(`[data-tab-id="${next.id}"]`)
      ?.focus();
  }

  return (
    <div className="sticky top-[68px] z-10 -mx-5 bg-cosmic-900/95 px-5 py-3 backdrop-blur-sm sm:-mx-8 sm:px-8 lg:top-[61px]">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="flex gap-2.5 overflow-x-auto pb-1"
      >
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`result-tab-${tab.id}`}
              data-tab-id={tab.id}
              aria-selected={active}
              aria-controls={`result-panel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={`min-h-12 shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium ${
                active
                  ? "border-gold-400 bg-gold-gradient font-bold text-cosmic-950"
                  : "border-gold-500/30 bg-cosmic-950 text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
