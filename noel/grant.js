import { auth } from "./auth.js";
import { ownerEmail } from "./access.js";
const user = await auth.getUserByEmail(ownerEmail);
if (
  !user.emailVerified ||
  user.disabled ||
  !process.env.ADMIN_UID ||
  user.uid !== process.env.ADMIN_UID
)
  throw Error("Kiểm tra UID DEV, email đã xác minh và trạng thái tài khoản.");
await auth.setCustomUserClaims(user.uid, {
  ...user.customClaims,
  nxShopOwner: true,
});
console.log("Đã gán DEV cho UID đã đối chiếu. Vui lòng đăng nhập lại.");
