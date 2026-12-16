import { redirect } from "next/navigation";

// The matrix now lives on /habits; keep old links working.
export default function HabitMatrixRedirect() {
  redirect("/habits");
}
