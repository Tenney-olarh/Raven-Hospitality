export function fetchUserData() {
  return new Promise((resolve) => {
    setTimeout(() => {
      const firstName = "Adaeze";
      const lastName = "Okonkwo";

      resolve({
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`,
        point: "0",
        remainingPoint: "65,000",
        tier: "GOLD",
        nextTier: "PLATINUM",
        confirmationID: "RVN8829-24",
      });
    }, 10000);
  });
}
