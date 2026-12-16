import type { JobStatus } from "@axentra/contracts";
import { STATUS_LABEL, STATUS_TONE } from "./labels";

export function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <span className={`inline-flex rounded-sm px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ${STATUS_TONE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
