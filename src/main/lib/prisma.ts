// src/main/lib/prisma.ts
import { PrismaClient } from "../../generated/prisma-client";

let prisma: PrismaClient | null = null;

function getPrismaSingleton() {
  if (!prisma) {
    prisma = new PrismaClient({
      log: ["error"]
    });
  }
  return prisma;
}

// Lazy singleton so DATABASE_URL can be set before first use.
const prismaSingleton = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaSingleton();
    const value = client[prop as keyof PrismaClient];
    return typeof value === "function" ? value.bind(client) : value;
  }
});

export { getPrismaSingleton };
export default prismaSingleton;