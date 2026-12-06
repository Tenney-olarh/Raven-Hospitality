import { useState } from "react";
import { useAuth } from "../context/auth-context";
import { awardServicePoints, serviceRewardMessage } from "../lib/rewards";
import { pushNotification } from "../lib/notifications";
import { createServiceRequest } from "../lib/service-requests";

// Order/Book/Request buttons award 500 points once per usage, create a
// service request for the admin team, and leave a notification for the guest.
export default function RewardActionButton({
  children,
  label = "service",
  category,
  item,
  details,
}) {
  const { user } = useAuth();
  const [state, setState] = useState("idle");

  const handleClick = async () => {
    if (state !== "idle") return;

    setState("saving");

    const result = await awardServicePoints(user, user?.email);

    if (category) {
      await createServiceRequest({
        user,
        category,
        item: item || label,
        details,
      });
    }

    await pushNotification(
      {
        message: serviceRewardMessage(result, label),
        type: "rewards",
      },
      user
    );
    setState("earned");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === "saving"}
      aria-label={state === "earned" ? "Points already added" : undefined}
      title={state === "earned" ? "500 points added to your rewards" : undefined}
    >
      {state === "saving"
        ? "Adding points..."
        : state === "earned"
        ? "+500 points earned"
        : children}
    </button>
  );
}
