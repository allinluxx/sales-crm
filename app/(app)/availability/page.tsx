import { redirect } from "next/navigation";

/** Booking hours now live in Settings. */
export default function Availability() {
  redirect("/settings");
}
