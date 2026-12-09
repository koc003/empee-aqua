import {
  Award,
  Building2,
  Droplets,
  ShieldCheck,
  Sliders,
  Wrench,
} from "lucide-react";
import "./AboutUs.css";

const TRUST_PILLARS = [
  {
    id: "expertise",
    icon: Wrench,
    title: "Direct Technical Expertise",
    description:
      "Hands-on, component-level understanding of RO membranes, pumps, filters, and water chemistry — never outsourced call-center guesswork.",
  },
  {
    id: "water-first",
    icon: Sliders,
    title: "Water-First Recommendations",
    description:
      "Every purifier or commercial plant is recommended around your actual raw water source and input TDS, never oversold.",
  },
  {
    id: "after-sales",
    icon: ShieldCheck,
    title: "Long-Term Service Commitment",
    description:
      "Consistent support for filter changes, membrane replacements, breakdown repairs, RO upgrades, and AMC plans long after installation.",
  },
  {
    id: "scale",
    icon: Building2,
    title: "Domestic & Commercial Capability",
    description:
      "From single-family kitchen purifiers to customized LPH commercial plants and softeners built for institutions and project sites.",
  },
];

const MILESTONES = [
  {
    value: "17+",
    label: "Years of Experience",
  },
  {
    value: "1,500+",
    label: "Customers Served",
  },
  {
    value: "15+",
    label: "CCCL Bengaluru Projects",
  },
];

function AboutUs() {
  return (
    <section className="about-section" id="about">
      <div className="about-container">
        <div className="about-layout">
          {/* Left Column: Business Story & Verified Milestones */}
          <div className="about-story">
            <div className="about-tag">
              <Droplets size={15} aria-hidden="true" />
              ABOUT EMPEE AQUA
            </div>

            <h2>
              17+ Years of Honest Water Purification &amp;
              <span> Dependable Service.</span>
            </h2>

            <p className="about-lead">
              Empee Aqua Water Treatment is built on more than 17 years of
              independent, hands-on experience in domestic and commercial RO
              water purification.
            </p>

            <p className="about-body">
              Safe drinking water depends on more than buying a purifier off a
              shelf. Water quality varies from street to street — and reliable
              purification requires matching the right filtration stages to your
              water source, installing the system properly, and maintaining it
              on time.
            </p>

            <p className="about-body">
              Whether we are installing an Empee Aqua domestic model for a
              family home, servicing an existing purifier, or commissioning
              customized LPH systems for commercial sites — including 15+
              successful projects for CCCL construction sites in Bengaluru — our
              priority has always been straightforward workmanship and
              long-term customer trust.
            </p>

            <div className="about-milestones">
              {MILESTONES.map((item) => (
                <div key={item.label} className="milestone-card">
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Core Operating Pillars */}
          <div className="about-pillars">
            <div className="about-pillars-header">
              <Award size={19} aria-hidden="true" />
              <span>Why Homes &amp; Businesses Choose Empee Aqua</span>
            </div>

            <div className="pillars-grid">
              {TRUST_PILLARS.map((pillar) => {
                const IconComponent = pillar.icon;

                return (
                  <article key={pillar.id} className="pillar-card">
                    <div className="pillar-icon">
                      <IconComponent size={20} aria-hidden="true" />
                    </div>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.description}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default AboutUs;