import { client, receiver } from "./payos.js";
const origin = new URL(process.env.APP_URL).origin;
if (!origin.startsWith("https://") || !client || !receiver)
  throw Error("Kiểm tra cấu hình HTTPS và payOS.");
try {
  const channel = await client.webhooks.confirm(origin + "/api/payos-webhook");
  if (channel.accountNumber !== receiver.account) throw Error();
  console.log("Đã xác nhận webhook và tài khoản nhận.");
} catch {
  console.error(
    "Chưa xác nhận được webhook hoặc tài khoản không khớp. Kiểm tra lại kênh payOS.",
  );
  process.exitCode = 1;
}
