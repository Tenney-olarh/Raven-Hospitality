import { REWARD_TIERS, formatPoints } from "../../lib/rewards";

function Status({
  userFullName,
  pointCount,
  remainingPoints,
  tier,
  nextTier,
  progress = 0,
  isBlack = false,
  hotelName,
  roomType,
  confirmationID,
  userCheckinDate,
  userCheckoutDate,
  image = "/room1.webp",
  onViewConfirmation,
  onManageStay,
  canManage = false,
}) {
  const hasConfirmation = Boolean(
    confirmationID && confirmationID !== "—"
  );

  return (
    <section className="status">
      {/* left section */}
      <div className="status__upcoming-event">
        <h2 className="status__title">Upcoming Journey</h2>
        <div className="event">
          <div className="event__img">
            <img
              src={image}
              alt="Hotel Room"
              width="512"
              height="512"
              loading="lazy"
              decoding="async"
            />
          </div>

          <div className="event__details">
            <div className="event__location">
              <img src="/location_icon.svg" alt="Location Icon" />{" "}
              <p>{hotelName}</p>
            </div>
            <div className="event__desc">
              <h3>{roomType}</h3>
              <p className="event__confirmation">
                <span>Confirmation #</span>
                {hasConfirmation ? (
                  <>
                    <span
                      className="event__confirmation-mask"
                      aria-label="Confirmation code hidden"
                    >
                      ••••••
                    </span>
                    <button
                      type="button"
                      className="event__view"
                      onClick={onViewConfirmation}
                    >
                      View
                    </button>
                  </>
                ) : (
                  <span>{confirmationID}</span>
                )}
              </p>
            </div>

            <div className="event__schedule">
              <div>
                <p>check-in</p>
                <h3>{userCheckinDate}</h3>
              </div>
              <div>
                <p>check-out</p>
                <h3>{userCheckoutDate}</h3>
              </div>
            </div>

            <button
              type="button"
              className="event__cta"
              onClick={onManageStay}
              disabled={!canManage}
              title={
                canManage
                  ? "Extend your stay or depart early"
                  : "Book a stay to manage it here"
              }
            >
              manage my stay
            </button>
          </div>
        </div>
      </div>

      {/* right section - status real-time check*/}
      <div className="status__rewards">
        <h2>Status and Rewards</h2>
        <div className={`reward${isBlack ? " reward--black" : ""}`}>
          <h3 className="reward__title">{tier} Member</h3>
          <p className="reward__user-name">{userFullName}</p>

          <ol className="tier-track" aria-label="Membership tiers">
            {REWARD_TIERS.map((item) => {
              const reached = pointCount >= item.min;
              const current = item.label === tier;

              return (
                <li
                  key={item.id}
                  className={`tier-track__item${reached ? " is-reached" : ""}${
                    current ? " is-current" : ""
                  }`}
                  aria-current={current ? "step" : undefined}
                >
                  <span className="tier-track__dot" aria-hidden="true" />
                  <span className="tier-track__name">{item.label}</span>
                  <span className="tier-track__min">
                    {item.min === 0 ? "0" : formatPoints(item.min)}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="reward__point">
            <p className="point__total">Total Points</p>
            <p className="point__count">{formatPoints(pointCount)}</p>
            <div className="point__status-bar">
              <div
                className="point__progress"
                style={{
                  width: `${Math.min(100, Math.max(0, progress))}%`,
                }}
              ></div>
            </div>
            <p className="point__remainder">
              {isBlack || !nextTier
                ? "TOP TIER REACHED · BLACK STATUS"
                : `${formatPoints(remainingPoints)} POINTS UNTIL ${String(
                    nextTier
                  ).toUpperCase()} STATUS`}
            </p>
          </div>

          <div className="reward__legend" aria-label="How points work">
            <span>+1,000 / night</span>
            <span>+500 / service</span>
            <span>−100 / cancelled night</span>
          </div>

          <a href="#" className="point__benefit">
            View Member Benefits
          </a>
        </div>
      </div>
    </section>
  );
}

export default Status;
