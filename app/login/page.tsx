import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { AuthErrorBanner } from "./AuthErrorBanner";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Anmelden · Boardroom" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="auth">
      <header>
        <p className="auth__brand">
          <BrandMark size={28} /> Boardroom
        </p>
        <h1 className="auth__title">
          Vom Business Angel zum Investment-Mogul.
        </h1>
        <p className="auth__lead">
          Sitz in Beiräten, bring Argumente ein, stimm ab und lerne dabei, wie
          Firmen wirklich funktionieren. Wir senden dir einen Login-Link, kein
          Passwort nötig.
        </p>
      </header>

      <Suspense>
        <AuthErrorBanner searchParams={searchParams} />
      </Suspense>

      <div className="auth__card">
        <LoginForm />
      </div>
    </main>
  );
}
