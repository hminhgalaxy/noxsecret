import backend from "./server.cjs";
export const { handle } = backend;

if (import.meta.main) {
  const { createServer } = await import("node:http");
  if (!process.env.INVENTORY_KEY) throw Error("Thiếu INVENTORY_KEY.");
  createServer(handle).listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
}
