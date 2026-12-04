import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiBell, FiLogOut, FiMenu, FiX } from "react-icons/fi";
import { useAuth } from "../../context/auth-context";

function formatNotificationTime(timestamp) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Navbar({ menu, notifications = [], onMarkRead }) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState("");
  const userMenuRef = useRef(null);
  const notificationRef = useRef(null);

  const closeMenu = () => setIsOpen(false);

  const fullName =
    user?.user_metadata?.full_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Guest";

  const avatarUrl =
    user?.user_metadata?.avatar_url || user?.user_metadata?.picture || "";
  const showAvatarImage = avatarUrl && failedAvatar !== avatarUrl;

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "G";

  useEffect(() => {
    if (!isUserMenuOpen) return undefined;

    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isUserMenuOpen]);

  useEffect(() => {
    if (!isNotificationsOpen) return undefined;

    const handleClickOutside = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setIsNotificationsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isNotificationsOpen]);

  const unreadCount = notifications.filter((item) => !item.read).length;

  const handleSignOut = async () => {
    setIsUserMenuOpen(false);
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <nav className={`navs ${isOpen ? "navs--open" : ""}`}>
      {/* Logo */}
      <Link to="/" onClick={closeMenu}>
        <img src="/logo.svg" alt="Site Logo" className="navselogo" />
      </Link>

      <div className="nav__bar">
        {/* Navigation Links */}
        <ul className={`nav__menus ${isOpen ? "open" : ""}`}>
          {menu.map((item) => (
            <li key={item.id}>
              <Link to={item.path} onClick={closeMenu}>
                {item.name}
              </Link>
            </li>
          ))}
        </ul>

        {/* Notifications */}
        <div className="nav__notification-wrap" ref={notificationRef}>
          <button
            type="button"
            className="nav__notification"
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
            aria-haspopup="menu"
            aria-expanded={isNotificationsOpen}
            onClick={() => {
              setIsNotificationsOpen((open) => !open);
              setIsUserMenuOpen(false);
            }}
          >
            <FiBell />
            {unreadCount > 0 && (
              <span className="nav__notification-dot" aria-hidden="true" />
            )}
          </button>

          {isNotificationsOpen && (
            <div className="nav__notifications" role="menu">
              <div className="nav__notifications-head">
                <p>Notifications</p>
                <div className="nav__notifications-head-actions">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="nav__notifications-mark"
                      onClick={onMarkRead}
                    >
                      Mark all read
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <span className="nav__notifications-count">
                      {notifications.length}
                    </span>
                  )}
                </div>
              </div>

              {notifications.length === 0 ? (
                <p className="nav__notifications-empty">
                  No notifications yet.
                </p>
              ) : (
                <>
                  <ul className="nav__notifications-list">
                    {notifications.map((item) => (
                      <li
                        key={item.id}
                        className={item.read ? undefined : "is-unread"}
                      >
                        <span
                          className="nav__notifications-icon"
                          aria-hidden="true"
                        >
                          <FiBell />
                        </span>
                        <div>
                          <p>{item.message}</p>
                          <span>{formatNotificationTime(item.createdAt)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="nav__notifications-foot">
                    Synced to your account · cleared after 7 days.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Account menu */}
        <div className="nav__user" ref={userMenuRef}>
          <button
            type="button"
            className="nav__avatar-button"
            aria-haspopup="menu"
            aria-expanded={isUserMenuOpen}
            aria-label="Open account menu"
            onClick={() => {
              setIsUserMenuOpen((open) => !open);
              setIsNotificationsOpen(false);
            }}
          >
            {showAvatarImage ? (
              <img
                src={avatarUrl}
                alt=""
                className="nav__avatar"
                width="80"
                height="80"
                onError={() => setFailedAvatar(avatarUrl)}
              />
            ) : (
              <span className="nav__avatar nav__avatar--initials" aria-hidden="true">
                {initials}
              </span>
            )}
          </button>

          {isUserMenuOpen && (
            <div className="nav__user-menu" role="menu">
              <div className="nav__user-details">
                <p className="nav__user-name">{fullName}</p>
                {user?.email && (
                  <p className="nav__user-email">{user.email}</p>
                )}
              </div>
              <button
                type="button"
                className="nav__signout"
                role="menuitem"
                onClick={handleSignOut}
              >
                <FiLogOut aria-hidden="true" />
                Sign out
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="nav__toggle"
          aria-label="Toggle navigation"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          {isOpen ? <FiX /> : <FiMenu />}
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
