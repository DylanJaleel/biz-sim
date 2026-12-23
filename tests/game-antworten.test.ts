import { describe, expect, it } from "vitest";
import { ANTWORT_ZAHL, antwortSatz } from "@/lib/game/results-antworten";
import { QUESTIONS, type Answer, type Topic } from "@/lib/game/results-texts";

const ARTEN: Answer[] = ["zahl", "zusage", "ausweichen", "cfo"];

describe("Antworten am Zahlentag", () => {
  it("jede Frage hat ihre eigenen Worte", () => {
    const alle: string[] = [];
    for (const topic of Object.keys(QUESTIONS) as Topic[]) {
      expect(ANTWORT_ZAHL[topic], topic).toBe(QUESTIONS[topic].length);
      QUESTIONS[topic].forEach((_, i) => {
        for (const a of ARTEN) {
          const s = antwortSatz(topic, i, a, "ZAHL", "ziel bis dann");
          if (topic === "zusage" && a === "zusage") expect(s).toBe("");
          else {
            expect(s, `${topic} ${i} ${a}`).toMatch(/^„.*“$/);
            expect(s).not.toMatch(/[{}]/);
            if (a === "zahl") expect(s, `${topic} ${i}`).toContain("ZAHL");
            if (a === "zusage") expect(s.toLowerCase(), `${topic} ${i}`).toContain("ziel bis dann");
            alle.push(s);
          }
        }
      });
    }
    expect(new Set(alle).size).toBe(alle.length);
  });

  it("schreibt die Zusage am Satzanfang groß", () => {
    expect(antwortSatz("marge", 0, "zusage", "", "marge über 9 %")).toContain("machen. Marge über 9 %");
  });
});
