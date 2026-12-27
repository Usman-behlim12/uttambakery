import React from "react";
import { NavLink } from "react-router-dom";
import {
    Award,
    Clock,
    MapPin,
    Phone,
    ShieldCheck,
    Sparkles,
    Store,
    Truck
} from "lucide-react";
import "../css/Home.css";

const CURRENT_YEAR = new Date().getFullYear();

const specialties = [
    {
        title: "Uttam Pista Toast",
        description:
            "Crisp, golden-baked pistachio rusks crafted with rich bakery butter and hand-picked pistachios.",
        tag: "Bestseller"
    },
    {
        title: "Uttam Rawa Toast",
        description:
            "Light, crunchy semolina toast with balanced sweetness—perfect for morning chai and retail shelves.",
        tag: "Daily Fresh"
    },
    {
        title: "Wholesale & Branch Supply",
        description:
            "Dedicated dispatch network supplying retail shops, distributors, and our Chembur branch every day.",
        tag: "Pan-City Delivery"
    }
];

const Home = () => {
    return (
        <div className="home-page">
            {/* TOP PUBLIC HEADER */}
            <header className="home-navbar">
                <div className="home-nav-inner">
                    <div className="home-brand">
                        <div className="home-brand-logo">U</div>
                        <div>
                            <h1>Uttam Bakery</h1>
                            <span>Fresh Baked Goodness Since Day One</span>
                        </div>
                    </div>

                    <nav className="home-nav-links" aria-label="Home navigation">
                        <a href="#specialties">Products</a>
                        <a href="#branches">Branches</a>

                    </nav>
                </div>
            </header>

            {/* HERO SECTION */}
            <section className="home-hero">
                <div className="home-hero-inner">
                    <div className="home-hero-text">
                        <span className="home-pill">
                            <Sparkles size={14} />
                            Freshly Baked Daily
                        </span>

                        <h2>
                            Traditional Taste, <br />
                            Crafted With Quality.
                        </h2>

                        <p>
                            Welcome to <strong>Uttam Bakery</strong>. From our ovens to
                            your shelves—we bake crisp toasts, rusks, and bakery
                            essentials with consistent quality and timely branch &amp;
                            wholesale deliveries.
                        </p>

                        <div className="home-hero-actions">
                            <a href="#specialties" className="home-primary-btn">
                                Explore Specialties
                            </a>
                            <NavLink to="/admin" className="home-secondary-btn">
                                Open Admin Portal
                            </NavLink>
                        </div>
                    </div>

                    <div className="home-hero-card">
                        <div className="hero-stat-item">
                            <Store size={22} />
                            <div>
                                <strong>Main Bakery &amp; Chembur</strong>
                                <span>Active Daily Dispatch</span>
                            </div>
                        </div>

                        <div className="hero-stat-item">
                            <Truck size={22} />
                            <div>
                                <strong>Fast Wholesale Delivery</strong>
                                <span>Box-wise Verified Supply</span>
                            </div>
                        </div>

                        <div className="hero-stat-item">
                            <Award size={22} />
                            <div>
                                <strong>Signature Bakery Quality</strong>
                                <span>Trusted by Clients &amp; Retailers</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* SPECIALTIES SECTION */}
            <section id="specialties" className="home-section">
                <div className="home-section-inner">
                    <div className="home-section-head">
                        <span>OUR SPECIALTIES</span>
                        <h3>Baked for Every Shelf &amp; Table</h3>
                    </div>

                    <div className="home-cards-grid">
                        {specialties.map((item) => (
                            <article className="home-feature-card" key={item.title}>
                                <span className="home-card-tag">{item.tag}</span>
                                <h4>{item.title}</h4>
                                <p>{item.description}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* BRANCHES & INFO */}
            <section id="branches" className="home-section home-section-muted">
                <div className="home-section-inner home-info-grid">
                    <div className="home-info-box">
                        <MapPin size={22} />
                        <div>
                            <h4>Branches</h4>
                            <p>Uttam Bakery Main Unit &amp; Chembur Branch</p>
                        </div>
                    </div>

                    <div className="home-info-box">
                        <Clock size={22} />
                        <div>
                            <h4>Operations</h4>
                            <p>Fresh Production &amp; Dispatch Daily</p>
                        </div>
                    </div>

                    <div className="home-info-box">
                        <Phone size={22} />
                        <div>
                            <h4>Management Portal</h4>
                            <p>
                                Authorized staff can access{" "}
                                <NavLink to="/admin">/admin</NavLink>
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* FOOTER */}
            <footer className="home-footer">
                <p>
                    © {CURRENT_YEAR} Uttam Bakery. All rights reserved.
                </p>
            </footer>
        </div>
    );
};

export default Home;
