import { redirect } from "next/navigation";

// The pipeline is now the main view of the board.
export default function Pipeline() {
  redirect("/companies");
}
