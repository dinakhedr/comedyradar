import { PERMISSION_GROUPS } from "@/lib/team-forms";

function Yes() {
  return (
    <span className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full bg-spotlight-yellow text-radar-purple">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12.5 L10 17.5 L19 7.5" />
      </svg>
      <span className="sr-only">Yes</span>
    </span>
  );
}

function No() {
  return (
    <span className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full bg-lavender text-radar-purple/70">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
        <path d="M6 12 H18" />
      </svg>
      <span className="sr-only">No</span>
    </span>
  );
}

/**
 * Manager or Moderator? as a permissions table, grouped, with a tick or a dash per role
 * (Dina, 18 Dec 2026; mockup "Team: Manager or Moderator" on the design canvas).
 */
export function RoleTable() {
  return (
    <table className="w-full border-separate border-spacing-0">
      <caption className="sr-only">What a Manager and a Moderator can do</caption>
      <thead>
        <tr>
          <th scope="col" className="px-2 pb-3 text-left align-bottom text-xs font-extrabold tracking-wider text-radar-purple/75 uppercase sm:px-3.5">
            Permission
          </th>
          <th scope="col" className="w-[84px] px-1 pb-3 align-bottom sm:w-28 sm:px-1.5">
            <span className="block rounded-xl bg-radar-purple px-1 py-2 text-center text-sm font-black text-white sm:text-base">Manager</span>
          </th>
          <th scope="col" className="w-[84px] px-1 pb-3 align-bottom sm:w-28 sm:px-1.5">
            <span className="block rounded-xl bg-spotlight-yellow px-1 py-2 text-center text-sm font-black text-radar-purple sm:text-base">Moderator</span>
          </th>
        </tr>
      </thead>
      {PERMISSION_GROUPS.map((g) => (
        <tbody key={g.title}>
          <tr>
            <th colSpan={3} scope="colgroup" className="rounded-[10px] bg-lavender px-2 py-2 text-left text-xs font-extrabold tracking-wider uppercase sm:px-3.5">
              {g.title}
            </th>
          </tr>
          {g.rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="border-b border-radar-purple/10 px-2 py-3 text-left align-middle font-normal sm:px-3.5">
                <span className="flex flex-wrap items-center gap-2 font-bold">
                  {r.label}
                  {r.soon && (
                    <span className="rounded-full bg-laugh-pink px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-stage-black">Coming soon</span>
                  )}
                </span>
                {r.note && <span className="mt-0.5 block text-sm text-radar-purple/75">{r.note}</span>}
              </th>
              <td className="border-b border-radar-purple/10 text-center align-middle">
                <Yes />
              </td>
              <td className="border-b border-radar-purple/10 text-center align-middle">{r.moderator ? <Yes /> : <No />}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
