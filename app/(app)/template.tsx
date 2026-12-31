import { NurSichtbar } from "@/components/shell/NurSichtbar";

// Gehört in jeden Ordner mit Unterseiten: Next.js versteckt verlassene Seiten je Ebene. tests/seiten.test.ts achtet darauf.
export default function Template({ children }: { children: React.ReactNode }) {
  return <NurSichtbar>{children}</NurSichtbar>;
}
