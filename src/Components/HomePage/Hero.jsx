function Hero({ userName, location, actions, onAction }) {
  const subtitle = location
    ? `Your sanctuary in the heart of ${location} awaits your arrival.`
    : "Your next sanctuary awaits your arrival.";

  return (
    <section className="hero">
      <div>
        <h1 className="hero__heading">Welcome back, {userName}</h1>
        <p className="hero__desc">{subtitle}</p>
      </div>

      <div className="hero__buttons">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => onAction?.(action)}
          >
            <img src={action.icon} alt={action.alt} />
            <p>
              {action.text}
              <span className="hero__arrow">{">"}</span>
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}

export default Hero;
