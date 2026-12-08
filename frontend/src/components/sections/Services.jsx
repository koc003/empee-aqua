import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  Droplets,
  Factory,
  Layers,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";

import { servicesList } from "../../data/servicesData";
import "./Services.css";

const SERVICE_ICON_MAP = {
  settings: Settings,
  wrench: Wrench,
  refresh: RefreshCw,
  layers: Layers,
  calendar: CalendarCheck,
  shield: ShieldCheck,
  factory: Factory,
};

function Services() {
  return (
    <section className="services-section" id="services">
      <div className="services-container">
        <div className="services-heading">
          <div className="services-tag">
            <Droplets size={15} aria-hidden="true" />
            INSTALLATION, REPAIR &amp; AMC
          </div>

          <h2>
            Complete RO Service &amp;
            <span> Maintenance Support.</span>
          </h2>

          <p>
            Buying an RO purifier is only the beginning. With over 17 years of
            hands-on field experience, we handle installation, filter and
            membrane replacements, breakdown repairs, and annual maintenance.
          </p>
        </div>

        <div className="services-grid">
          {servicesList.map((service) => {
            const IconComponent =
              SERVICE_ICON_MAP[service.iconKey] || Wrench;

            return (
              <article
                key={service.id}
                className={`service-card ${
                  service.featuredWide ? "service-card-wide" : ""
                }`}
              >
                <div className="service-card-main">
                  <div className="service-card-top">
                    <div className="service-icon-box">
                      <IconComponent size={22} aria-hidden="true" />
                    </div>

                    {service.audience && (
                      <span className="service-audience">
                        {service.audience}
                      </span>
                    )}
                  </div>

                  <h3>{service.title}</h3>

                  {service.summary && (
                    <p className="service-summary">{service.summary}</p>
                  )}
                </div>

                {service.includes?.length > 0 && (
                  <ul className="service-includes">
                    {service.includes.map((point) => (
                      <li key={point}>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>

        {/* Single Unified Get a Service CTA */}
        <div className="services-cta-banner">
          <div>
            <h3>Need RO Repair, Filter Change, or AMC Support?</h3>
            <p>
              Existing customers can sign in to book directly from their
              registered RO units — or continue as a guest with your model and
              address details.
            </p>
          </div>

          <Link to="/book-service" className="services-cta-btn">
            Get a Service
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default Services;