// Shared form controls keep every input the same size on small screens.
// Explicit height stops iOS date/time fields collapsing when empty.
export const inputClass =
  "mt-1 box-border h-12 min-h-[3rem] w-full min-w-0 max-w-full rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-3 text-sm leading-5 text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none";

export const primaryButtonClass =
  "box-border flex h-12 min-h-[3rem] w-full min-w-0 max-w-full items-center justify-center rounded-lg bg-gold-gradient px-4 py-3 text-sm font-bold leading-5 text-cosmic-950 shadow-gold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60";
