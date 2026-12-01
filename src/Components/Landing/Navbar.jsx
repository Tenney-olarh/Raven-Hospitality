import { useState } from "react"
import { Link, useLocation } from "react-router-dom"
import logo from "../../assets/logo.svg"
import "./Navbar.css"
function Navbar (){
    const [menuOpen, setMenuOpen] = useState(false);
    const { pathname } = useLocation();
    const isLanding = pathname === "/";

    const closeMenu = () => setMenuOpen(false);

    return (
        <nav className="navbar">
           <div className="navbar-logo">
            <Link to="/" aria-label="Raven Hospitality home">
              <img src={logo} alt="Raven Hospitality" width="152" height="42" />
            </Link>
           </div>
           <ul className={`nav-links ${menuOpen ? "open" : ""}`}>
            <li><a href={isLanding ? "#about" : "/#about"} onClick={closeMenu}>About</a></li>
            <li><a href={isLanding ? "#stays" : "/#stays"} onClick={closeMenu}>Stays</a></li>
            <li><a href={isLanding ? "#why-raven" : "/#why-raven"} onClick={closeMenu}>Why Raven</a></li>
            <li className="mobile-action">
                <Link to="/login" className="signin" onClick={closeMenu}>Sign In</Link>
            </li>
            <li className="mobile-action">
                <Link to="/stays" onClick={closeMenu}><button className="book-btn">Book Now</button></Link>
            </li>
           </ul>
           <div className="nav-action">
            <Link to= "/login" className="signin">Sign In</Link>
            <Link to= "/stays"><button className="book-btn">Book Now</button></Link>
           </div>
           <button
            className={`hamburger ${menuOpen ? "active" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
           >
            <span></span>
            <span></span>
            <span></span>
           </button>
        </nav>
    )
};
export default Navbar
