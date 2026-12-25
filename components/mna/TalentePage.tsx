import { currentGame } from "@/lib/current-game";
import { talenteView } from "@/lib/talente-view";
import { Listen } from "./Investors";
import { Ehemalig } from "@/components/gipfel/Ehemalig";
import { ehemaligView } from "@/lib/game/ehemalige";
import { Talente } from "./Talente";

/** Neben den Ranglisten: junge Leute und ihre Firmen, die man im Blick haben sollte. */
export async function TalentePage() {
  const { state, revision } = await currentGame();
  const v = talenteView(state);
  const ehemalig = ehemaligView(state);
  return (
    <div className="page league tal">
      <header className="page__head">
        <p className="eyebrow">Wirtschaftsblatt</p>
        <h1 className="page__title">Im Blick</h1>
        <p className="page__lead">Junge Leute mit eigener Firma. Sie machen auch ohne dich Karriere, und du bist nicht der Einzige, der hinschaut.</p>
        <Listen aktiv="talente" />
      </header>
      {ehemalig && <Ehemalig v={ehemalig} revision={revision} />}
      <Talente v={v} revision={revision} />
    </div>
  );
}
