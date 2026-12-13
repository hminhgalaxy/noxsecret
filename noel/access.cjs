const ownerEmail = "hminhgalaxy@gmail.com";
function owner(user) {
  return (
    user.emailVerified &&
    !user.disabled &&
    user.email?.toLowerCase() === ownerEmail &&
    user.customClaims?.nxShopOwner === true
  );
}

module.exports = { ownerEmail, owner };
