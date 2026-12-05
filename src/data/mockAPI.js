export function fetchUserData() {
  const firstName = "Adaeze";
  const lastName = "Okonkwo";

  return Promise.resolve({
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    point: "0",
    remainingPoint: "65,000",
    tier: "GOLD",
    nextTier: "PLATINUM",
    confirmationID: "RVN8829-24",
  });
}
