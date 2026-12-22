import "server-only";
import { cookies } from "next/headers";

// „Welt“: Nach dem Login und nach dem Monatsabschluss landest du am
// Schreibtisch, und zum Signing reist du an. Standard an, im Konto abschaltbar.

export const WELT_COOKIE = "welt";

export async function weltAn(): Promise<boolean> {
  return (await cookies()).get(WELT_COOKIE)?.value !== "aus";
}
