// Shared form controls keep every input the same width on small screens.
// min-w-0 stops iOS date/time fields from forcing their intrinsic width.
export const inputClass =
  "mt-1 box-border w-full min-w-0 max-w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none";

export const primaryButtonClass =
  "box-border w-full min-w-0 max-w-full rounded-lg bg-gold-gradient px-4 py-2.5 text-sm font-bold text-cosmic-950 shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";
