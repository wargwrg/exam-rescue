// Shown in Exam Rescue and Coursework Command when Student Balance has limited study hours around shifts.
import { useStore } from "../lib/store";
import { dayNum, dayShort } from "../lib/dates";

export function ShiftNotice() {
  const { studyLimitedDays } = useStore();
  if (!studyLimitedDays.length) return null;
  const list = studyLimitedDays.slice(0, 5).map((d) => `${dayShort(d)} ${dayNum(d)}`).join(", ");
  return (
    <a href="#/sb/balance" className="bg-[var(--bg-EFF6FF)] border border-[var(--bd-BFDBFE)] text-[var(--tx-1E3A8A)] rounded-xl px-3 py-2.5 text-[13px] no-underline flex gap-2 items-start">
      <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0 mt-1.5 bg-[var(--bg-1D4ED8)]" />
      <span>
        <b>Planned around your shifts:</b> fewer study hours on {list}
        {studyLimitedDays.length > 5 ? " and more" : ""} because of work or classes in Student Balance. Your plan uses the hours left.
      </span>
    </a>
  );
}
