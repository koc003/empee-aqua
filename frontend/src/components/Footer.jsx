import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Droplets,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";

import { useSiteData } from "../context/useSiteData";
import "./Footer.css";

function Footer() {
  const { businessInfo } = useSiteData();
  const currentYear = new Date().getFullYear();

  function handleHomeClick() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hasPhone = Boolean(businessInfo.phoneDisplay && businessInfo.phoneHref);
  const whatsappUrl = businessInfo.whatsappNumber
    ? `https://wa.me/${businessInfo.whatsappNumber}?text=${encodeURIComponent(
        `Hi ${businessInfo.shortName}, I would like to enquire about RO water purifiers or servicing.`
      )}`
    : null;

  return (
    <footer className="site-footer">
      <div className="footer-container">
        <div className="footer-grid">
          {/* Column 1: Brand & Business Summary */}
          <div className="footer-brand-col">
            <Link to="/" className="footer-brand" onClick={handleHomeClick}>
              <div className="footer-brand-icon">
                <Droplets size={23} aria-hidden="true" />
              </div>
              <div className="footer-brand-text">
                <span>{(businessInfo.shortName || "EMPEE AQUA").toUpperCase()}</span>
                <small>WATER TREATMENT</small>
              </div>
            </Link>

            <p className="footer-tagline">
              17+ years of trusted experience in domestic RO purifiers,
              customized commercial LPH plants, water softeners, installation,
              and dependable after-sales servicing.
            </p>

            {businessInfo.socialLinks?.length > 0 && (
              <div className="footer-socials">
                {businessInfo.socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-social-link"
                  >
                    {social.label}
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Quick Navigation */}
          <div className="footer-links-col">
            <h3>Navigation</h3>
            <ul>
              <li>
                <Link to="/" onClick={handleHomeClick}>
                  Home
                </Link>
              </li>
              <li>
                <Link to="/products">Products</Link>
              </li>
              <li>
                <a href="/#domestic">Domestic RO</a>
              </li>
              <li>
                <a href="/#commercial">Commercial RO</a>
              </li>
              <li>
                <a href="/#services">Services</a>
              </li>
              <li>
                <a href="/#about">About Us</a>
              </li>
              <li>
                <a href="/#contact">Contact Us</a>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Actions */}
          <div className="footer-links-col">
            <h3>Quick Actions</h3>
            <ul>
              <li>
                <Link to="/book-service">
                  Get a Service
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link to="/book-now">Book Domestic RO</Link>
              </li>
              <li>
                <Link to="/book-demo">Book a Demo</Link>
              </li>
              <li>
                <Link to="/request-quote?type=commercial">
                  Commercial Quote
                </Link>
              </li>
              <li>
                <Link to="/login">Customer Sign In</Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact Details */}
          <div className="footer-contact-col">
            <h3>Contact Details</h3>

            <ul className="footer-contact-list">
              <li>
                <Phone size={16} aria-hidden="true" />
                {hasPhone ? (
                  <a href={`tel:${businessInfo.phoneHref}`}>
                    {businessInfo.phoneDisplay}
                  </a>
                ) : (
                  <span>Phone number updating shortly</span>
                )}
              </li>

              <li>
                <MessageCircle size={16} aria-hidden="true" />
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp Support
                  </a>
                ) : (
                  <span>WhatsApp contact updating shortly</span>
                )}
              </li>

              {businessInfo.email && (
                <li>
                  <Mail size={16} aria-hidden="true" />
                  <a href={`mailto:${businessInfo.email}`}>
                    {businessInfo.email}
                  </a>
                </li>
              )}

              <li>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {businessInfo.address ||
                    "Service & office address updating shortly"}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>
            &copy; {currentYear} {businessInfo.name}. All rights reserved.
          </p>
          <p className="footer-bottom-note">
            Pure Water. Healthy Living. Trusted Service.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;