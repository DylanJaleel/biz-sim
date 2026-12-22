import { redirect } from "next/navigation";
import { weltAn } from "@/lib/welt-an";

/** Wohin es nach dem Login geht: ins Schlafzimmer deines Zuhauses, oder ohne „Welt“ direkt ins Dashboard. */
export async function GET() {
  redirect((await weltAn()) ? "/schreibtisch?raum=schlafen" : "/");
}
