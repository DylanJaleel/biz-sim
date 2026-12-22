import { describe, expect, it } from "vitest";
import { applyAction, newGame } from "../lib/game/engine";
import { mailGroup, mailTask, postMails } from "../lib/game/post-view";
import { parseAction } from "../lib/game/validate";
import type { GameState, Mail } from "../lib/game/types";

const mail = (id: string, data: Partial<Mail>): Mail => ({ id, month: 1, kind: "system", from: "A", subject: "B", body: "C", read: false, ...data });

describe("Posteingang nach Thema", () => {
  it("ordnet jede Art einem Thema zu", () => {
    expect(mailGroup(mail("1", { kind: "deal", startupId: "x" }))).toBe("angebote");
    expect(mailGroup(mail("1", { kind: "system", consortiumId: "x" }))).toBe("angebote");
    for (const kind of ["round", "shares", "exit"] as const) expect(mailGroup(mail("1", { kind, startupId: "x" }))).toBe("runden");
    expect(mailGroup(mail("1", { kind: "system", startupId: "x" }))).toBe("firmen");
    expect(mailGroup(mail("1", { kind: "gray" }))).toBe("netzwerk");
    expect(mailGroup(mail("1", {}))).toBe("buero");
  });

  it("erkennt offene Angebote als Aufgabe, bis sie beantwortet sind", () => {
    const state = { ...newGame(5), cash: 1_000_000 } as GameState;
    const deal = state.mails.find((m) => m.kind === "deal" && state.startups.some((s) => s.id === m.startupId && s.status === "offered"))!;
    expect(mailTask(state, deal)).not.toBeNull();
    const after = applyAction(state, { type: "decline", startupId: deal.startupId! }).state;
    expect(mailTask(after, after.mails.find((m) => m.id === deal.id)!)).toBeNull();
  });

  it("fragt bei mehreren Mails zur selben Sache nur einmal", () => {
    const state = { ...newGame(5) } as GameState;
    const deal = state.mails.find((m) => m.kind === "deal" && state.startups.some((s) => s.id === m.startupId && s.status === "offered"))!;
    const twice = { ...state, mails: [{ ...deal, id: "neu" }, ...state.mails] };
    const tasks = postMails(twice).filter((m) => m.task && m.startupId === deal.startupId);
    expect(tasks.map((m) => m.id)).toEqual(["neu"]);
  });

  it("markiert mehrere Nachrichten auf einmal als gelesen", () => {
    const state = newGame(5);
    const ids = state.mails.map((m) => m.id);
    const after = applyAction(state, { type: "readMails", mailIds: ids }).state;
    expect(after.mails.every((m) => m.read)).toBe(true);
    expect(parseAction({ type: "readMails", mailIds: ids })).toEqual({ type: "readMails", mailIds: ids });
    expect(parseAction({ type: "readMails", mailIds: [1] })).toBeNull();
  });
});
