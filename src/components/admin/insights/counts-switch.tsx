/**
 * "Show numbers" switch on admin Insights: a plain checkbox. Every Bars list inside the
 * same `group` element swaps its % for the plain number while it is ticked (CSS only).
 */
export function CountsSwitch() {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-extrabold text-radar-purple">
      <input id="show-counts" type="checkbox" role="switch" className="peer sr-only" />
      <span
        className="relative h-6 w-11 shrink-0 rounded-full bg-radar-purple/20 transition-colors peer-checked:bg-radar-purple peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-radar-purple"
        aria-hidden
      >
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-all group-has-[#show-counts:checked]:left-[22px]" />
      </span>
      Show numbers
    </label>
  );
}
