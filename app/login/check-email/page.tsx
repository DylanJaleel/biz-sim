import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "E-Mail prüfen · Boardroom" };

export default function CheckEmailPage() {
  return (
    <main className="auth">
      <h1 className="auth__title">Prüfe dein Postfach</h1>
      <p className="auth__lead">
        Wir haben dir einen Login-Link geschickt. Öffne ihn auf diesem Gerät, um
        dich anzumelden. Der Link ist 24 Stunden gültig und kann nur einmal
        verwendet werden.
      </p>
      {process.env.NODE_ENV === "development" && (
        <p className="auth__note">
          Entwicklungsmodus ohne <code>RESEND_API_KEY</code>: Der Link steht in
          der Server-Konsole.
        </p>
      )}
      <Link href="/login" className="btn auth__btn">
        Andere E-Mail-Adresse verwenden
      </Link>
    </main>
  );
}
