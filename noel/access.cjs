const ownerEmail = "hminhgalaxy@gmail.com";
function owner(user) {
  return (
    user.emailVerified &&
    !user.disabled &&
    user.email?.toLowerCase() === ownerEmail &&
    (user.customClaims?.nxShopOwner === true ||
      (!!process.env.ADMIN_UID?.trim() && user.uid === process.env.ADMIN_UID.trim()))
  );
}

module.exports = { ownerEmail, owner };

