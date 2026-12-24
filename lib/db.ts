import { Prisma, PrismaClient } from "@prisma/client";
import { trackClient } from "./usage";

declare global {
  var prismaGlobal: PrismaClient | undefined;
}

/**
 * Die Datenbank schläft, wenn niemand spielt, und braucht beim Aufwachen manchmal
 * länger als der erste Versuch wartet. Dann kam noch nichts an, also gilt: noch einmal.
 */
export async function einmalNeu<T>(tu: () => PromiseLike<T>, pause = 600): Promise<T> {
  try {
    return await tu();
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientInitializationError)) throw e;
    await new Promise((r) => setTimeout(r, pause));
    return tu();
  }
}

/**
 * Lazily creates the Prisma Client so merely importing this module (e.g. at
 * build time, before DATABASE_URL is known) never touches the database.
 * Local dev points DATABASE_URL at the PGlite socket server (`npm run dev`);
 * production points it at a managed Postgres instance.
 */
export function getDb(): PrismaClient {
  if (!globalThis.prismaGlobal) {
    const client = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
    // Counts database activity for the cost estimate on the account page.
    trackClient(client);
    globalThis.prismaGlobal = client.$extends({ query: { $allOperations: ({ args, query }) => einmalNeu(() => query(args)) } }) as unknown as PrismaClient;
  }
  return globalThis.prismaGlobal;
}
