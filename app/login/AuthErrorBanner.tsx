export async function AuthErrorBanner({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  if (!error) return null;

  const message =
    error === "Verification"
      ? "Dieser Login-Link ist abgelaufen oder wurde bereits verwendet. Fordere einen neuen an."
      : "Die Anmeldung hat nicht geklappt. Bitte versuche es erneut.";

  return (
    <p role="alert" className="auth__error auth__error--box">
      {message}
    </p>
  );
}
