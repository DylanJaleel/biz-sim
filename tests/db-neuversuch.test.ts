import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { einmalNeu } from "../lib/db";

const schlaeft = () => new Prisma.PrismaClientInitializationError("Can't reach database server", "6");

describe("Datenbank wacht auf", () => {
  it("versucht es genau einmal neu", async () => {
    let n = 0;
    expect(await einmalNeu(async () => (++n === 1 ? Promise.reject(schlaeft()) : "da"), 0)).toBe("da");
    expect(n).toBe(2);
    n = 0;
    await expect(einmalNeu(async () => (n++, Promise.reject(schlaeft())), 0)).rejects.toThrow("reach");
    expect(n).toBe(2);
  });
  it("wiederholt keine anderen Fehler", async () => {
    let n = 0;
    await expect(einmalNeu(async () => (n++, Promise.reject(new Error("kaputt"))), 0)).rejects.toThrow("kaputt");
    expect(n).toBe(1);
  });
});
