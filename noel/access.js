export const ownerEmail = "hminhgalaxy@gmail.com";
export function owner(user) {
  return (
    user.emailVerified &&
    !user.disabled &&
    user.email?.toLowerCase() === ownerEmail &&
    user.customClaims?.nxShopOwner === true
  );
}
