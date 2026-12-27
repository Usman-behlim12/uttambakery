import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import {
    Award,
    CheckCircle2,
    Clock,
    Coffee,
    Eye,
    Globe,
    Heart,
    MapPin,
    Pause,
    Phone,
    Play,
    Sparkles,
    Store,
    Truck,
    Wheat,
    X
} from "lucide-react";
import ownerPosterImg from "../assets/uttam-owner-poster.jpg";
import serviceTourImg from "../assets/uttam-service-tour.jpg";
import uttamPistaBoxImg from "../assets/uttam-pista-box.jpg";
import milkPistaRuskBoxImg from "../assets/milk-pista-rusk-box.jpg";
import stackedPistaBoxesImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.39 PM (2).jpeg";
import goldenRawaToastImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (20).jpeg";
import sesameRoundRuskImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (2).jpeg";
import khariPuffImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (3).jpeg";
import tuttiFruttiCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (5).jpeg";
import jamDropCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (6).jpeg";
import jeeraCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (8).jpeg";
import strawberryRosettePackImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (15).jpeg";
import heartJamCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (14).jpeg";
import pistaLongCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (16).jpeg";
import doubleJamPistaCookieImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (10).jpeg";
import assortedCookiesImg from "../assets/WhatsApp Image 2026-12-27 at 5.35.38 PM (11).jpeg";
import "../css/Home.css";

const CURRENT_YEAR = new Date().getFullYear();

const marqueeItems = [
    "Delhi Wale Swad ♥",
    "Har Chai Ka Perfect Saathi!",
    "Crispy • Crunchy • Full of Taste",
    "Real Pista • Real Taste ♥",
    "Wholesale Rate Direct Supply",
    "Anywhere in Maharashtra & Other States"
];

const qualityPillars = [
    {
        title: "Rich Pista Taste",
        description:
            "Hand-picked pistachios blended for rich aroma and unmistakable crunch in every bite.",
        icon: Sparkles
    },
    {
        title: "Crispy & Crunchy",
        description:
            "Double-baked to golden crisp perfection crafted specially for morning and evening chai.",
        icon: Coffee
    },
    {
        title: "Premium Quality",
        description:
            "Consistent taste, hygienic baking standards, and sealed box freshness on every batch.",
        icon: Award
    },
    {
        title: "Made With Love",
        description:
            "Authentic Delhi wale swad baked with care since day one at Ghatkopar West, Mumbai.",
        icon: Heart
    }
];

const signatureBoxes = [
    {
        title: "Uttam Special Pista Toast",
        tag: "Signature Dabba",
        image: uttamPistaBoxImg,
        description:
            "Crisp, golden-baked pistachio rusks crafted with rich bakery butter and real pistas—Har Chai Ka Perfect Saathi!"
    },
    {
        title: "Milk Pista Rusk (Kissan Bakery)",
        tag: "ISO Certified",
        image: milkPistaRuskBoxImg,
        description:
            "Rich milk & roasted pistachio rusks packed in sealed boxes—creamy crunch loved across retail & wholesale counters."
    },
    {
        title: "Uttam Pista Toast Wholesale Packs",
        tag: "Bulk Dispatch",
        image: stackedPistaBoxesImg,
        description:
            "Freshly packed stacked cartons ready for direct shop, agency, and inter-state dispatch from Ghatkopar West."
    }
];

const bakeryProducts = [
    {
        title: "Golden Rawa Toast",
        category: "rusks",
        tag: "Daily Fresh Rusk",
        image: goldenRawaToastImg,
        description: "Light, crunchy semolina toast baked golden every day."
    },
    {
        title: "Sesame Round Rusk",
        category: "rusks",
        tag: "Chai Special",
        image: sesameRoundRuskImg,
        description:
            "Rounded crispy rusks topped with toasted white sesame seeds."
    },
    {
        title: "Khari, Puff & Namkeen",
        category: "snacks",
        tag: "Flaky Snacks",
        image: khariPuffImg,
        description:
            "Fresh multi-layered puff khari, sugar puff & crisp bakery snacks."
    },
    {
        title: "Tutti-Frutti Butter Cookie",
        category: "cookies",
        tag: "Fresh Cookies",
        image: tuttiFruttiCookieImg,
        description:
            "Swirled butter biscuit topped with colorful sweet tutti-frutti."
    },
    {
        title: "Jam Drop Butter Cookie",
        category: "cookies",
        tag: "Bakery Classic",
        image: jamDropCookieImg,
        description:
            "Crisp golden butter cookie filled with rich red berry jam."
    },
    {
        title: "Jeera Butter Cookie",
        category: "cookies",
        tag: "Namkeen Cookie",
        image: jeeraCookieImg,
        description:
            "Sweet & salted roasted cumin butter biscuits for tea time."
    },
    {
        title: "Strawberry Pink Cookies",
        category: "cookies",
        tag: "Special Pack",
        image: strawberryRosettePackImg,
        description:
            "Festive pink strawberry butter biscuits with sugar sprinkles."
    },
    {
        title: "Heart Jam Biscuit",
        category: "cookies",
        tag: "Kids Favourite",
        image: heartJamCookieImg,
        description:
            "Crunchy heart-shaped bakery biscuit glazed with sweet jam."
    },
    {
        title: "Pista Roasted Cookie",
        category: "cookies",
        tag: "Rich Pista",
        image: pistaLongCookieImg,
        description:
            "Golden fluted butter cookie studded with crunchy pistachio bits."
    },
    {
        title: "Double-Layer Jam & Pista Cookie",
        category: "cookies",
        tag: "Premium Bite",
        image: doubleJamPistaCookieImg,
        description:
            "Ribbed long cookie finished with jam stripe & pista edge."
    },
    {
        title: "Assorted Bakery Cookies",
        category: "cookies",
        tag: "All Varieties",
        image: assortedCookiesImg,
        description:
            "Complete variety of chocolate, jam, jeera & pista bakery biscuits."
    }
];

const categoryTabs = [
    { id: "all", label: "All Items" },
    { id: "rusks", label: "Toasts & Rusks" },
    { id: "cookies", label: "Butter Cookies" },
    { id: "snacks", label: "Khari & Snacks" }
];

const Home = () => {
    const [activeCategory, setActiveCategory] = useState("all");
    const [marqueePaused, setMarqueePaused] = useState(false);
    const [lightboxProduct, setLightboxProduct] = useState(null);
    const dialogRef = useRef(null);

    const visibleProducts = useMemo(() => {
        if (activeCategory === "all") return bakeryProducts;
        return bakeryProducts.filter((p) => p.category === activeCategory);
    }, [activeCategory]);

    const handleCategorySelect = (categoryId) => {
        if (typeof document.startViewTransition === "function") {
            document.startViewTransition(() => {
                setActiveCategory(categoryId);
            });
        } else {
            setActiveCategory(categoryId);
        }
    };

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (lightboxProduct) {
            if (!dialog.open) dialog.showModal();
        } else if (dialog.open) {
            dialog.close();
        }
    }, [lightboxProduct]);

    return (
        <div className="home-page">
            {/* NATIVE SCROLL PROGRESS BAR */}
            <div className="home-scroll-progress" aria-hidden="true" />

            {/* TOP GLASSMORPHISM NAVBAR */}
            <header className="home-navbar">
                <div className="home-nav-inner">
                    <div className="home-brand">
                        <div className="home-brand-logo">U</div>
                        <div>
                            <h1>Uttam Bakery</h1>
                            <span>
                                Delhi Wale Swad • Har Chai Ka Perfect Saathi!
                            </span>
                        </div>
                    </div>

                    <nav className="home-nav-links" aria-label="Home navigation">
                        <a href="#services">Services</a>
                        <a href="#specialties">Products</a>
                        <a href="#quality">Quality</a>
                        <a href="#branches">Contact</a>
                        <a href="tel:7020634766" className="home-call-pill">
                            <Phone size={14} />
                            7020634766
                        </a>
                    </nav>
                </div>
            </header>

            {/* HERO SPOTLIGHT SECTION */}
            <section className="home-hero">
                <div className="home-hero-grid-bg" aria-hidden="true" />
                <div className="home-hero-inner">
                    <div className="home-hero-text">
                        <div className="home-badge-row">
                            <span className="home-pill">
                                <Sparkles size={14} />
                                Delhi Wale Swad ♥
                            </span>
                            <span className="home-pill home-pill-gold">
                                <Wheat size={14} />
                                Real Pista • Real Taste
                            </span>
                        </div>

                        <p className="home-brand-kicker">
                            UTTAM BAKERY — SIGNATURE PISTA TOAST
                        </p>

                        <h2>
                            Har Chai Ka <br />
                            <span className="home-hero-gradient-word">
                                Perfect Saathi!
                            </span>
                        </h2>

                        <p className="home-tagline-strip">
                            Crispy • Crunchy • Full of Taste
                        </p>

                        <p className="home-hero-desc">
                            Welcome to <strong>Uttam Bakery</strong>. From our
                            ovens in <strong>Ghatkopar West, Mumbai</strong> to
                            tea tables and wholesale counters across
                            Maharashtra—experience pure pistachio crunch, fresh
                            cookies, and dependable box dispatch.
                        </p>

                        <div className="home-hero-actions">
                            <a href="tel:7020634766" className="home-primary-btn">
                                <Phone size={16} />
                                Order Now: 7020634766
                            </a>
                            <a
                                href="#specialties"
                                className="home-secondary-btn"
                            >
                                Explore Boxes &amp; Products
                            </a>
                        </div>

                        <div className="home-hero-stats">
                            <div className="home-mini-stat">
                                <strong>14+</strong>
                                <span>Fresh Bakery Items</span>
                            </div>
                            <div className="home-mini-stat">
                                <strong>Pan-MH</strong>
                                <span>&amp; Bulk State Delivery</span>
                            </div>
                            <div className="home-mini-stat">
                                <strong>100%</strong>
                                <span>Wholesale Fresh Stock</span>
                            </div>
                        </div>

                        <div className="home-hero-contact-bar">
                            <span>
                                <Phone size={14} />
                                <a href="tel:7020634766">7020634766</a> |{" "}
                                <a href="tel:9766792451">9766792451</a>
                            </span>
                            <span>
                                <MapPin size={14} />
                                Ghatkopar West, Mumbai - 400086
                            </span>
                        </div>
                    </div>

                    {/* HIGHLIGHTED THIRD IMAGE SPOTLIGHT */}
                    <div className="home-hero-showcase">
                        <div className="home-poster-frame">
                            <span className="home-poster-ribbon">
                                Special Pista Toast
                            </span>
                            <img
                                src={ownerPosterImg}
                                alt="Uttam Bakery Pista Toast — Har Chai Ka Perfect Saathi"
                                className="home-showcase-img"
                            />
                        </div>
                        <div className="home-showcase-caption">
                            <div>
                                <strong>
                                    Uttam Bakery — Special Pista Toast
                                </strong>
                                <span>Crispy • Crunchy • Full of Taste</span>
                            </div>
                            <span className="home-caption-tag">
                                Real Pista Taste
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            {/* ANIMATED BRAND THOUGHT MARQUEE WITH PAUSE CONTROL */}
            <div className="home-marquee-bar" aria-label="Brand highlights">
                <div className="home-marquee-track-wrap">
                    <div
                        className={`home-marquee-track ${marqueePaused ? "is-paused" : ""
                            }`}
                    >
                        {[...marqueeItems, ...marqueeItems].map((text, idx) => (
                            <span className="home-marquee-item" key={idx}>
                                <Sparkles size={13} />
                                {text}
                            </span>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    className="home-marquee-toggle"
                    onClick={() => setMarqueePaused((p) => !p)}
                    aria-label={
                        marqueePaused
                            ? "Play scrolling highlights"
                            : "Pause scrolling highlights"
                    }
                >
                    {marqueePaused ? <Play size={13} /> : <Pause size={13} />}
                    <span>{marqueePaused ? "Play" : "Pause"}</span>
                </button>
            </div>

            {/* FOUR QUALITY PILLARS BENTO STRIP */}
            <section id="quality" className="home-pillars-section">
                <div className="home-section-inner">
                    <div className="home-pillars-grid">
                        {qualityPillars.map((pillar) => {
                            const Icon = pillar.icon;
                            return (
                                <article
                                    className="home-pillar-card home-scroll-reveal"
                                    key={pillar.title}
                                >
                                    <div className="home-pillar-icon">
                                        <Icon size={22} />
                                    </div>
                                    <div>
                                        <h4>{pillar.title}</h4>
                                        <p>{pillar.description}</p>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* SERVICE SECTION RIGHT BELOW MAIN CONTENT (UNCROPPED + ANIMATED POSTER) */}
            <section id="services" className="home-service-section">
                <div className="home-section-inner">
                    <div className="home-service-grid">
                        {/* FULL UNCROPPED ANIMATED SERVICE POSTER */}
                        <div className="home-service-poster-stage">
                            <div
                                className={`home-service-poster-card ${marqueePaused ? "is-paused" : ""
                                    }`}
                            >
                                <span className="home-service-floating-badge">
                                    <Truck size={14} />
                                    Pista Tour Dispatch
                                </span>
                                <img
                                    src={serviceTourImg}
                                    alt="Uttam Bakery Pista Tour — Wholesale Rate Delivery Anywhere in Maharashtra and Other States"
                                    className="home-service-poster-img"
                                />
                            </div>
                        </div>

                        {/* SERVICE DETAILS & COVERAGE */}
                        <div className="home-service-content">
                            <span className="home-service-kicker">
                                OUR DELIVERY SERVICE • UTTAM BAKERY PISTA TOUR
                            </span>

                            <h3>
                                Anywhere in Maharashtra &amp;{" "}
                                <span>Bulk Supply Across States</span>
                            </h3>

                            <p className="home-service-lead">
                                We are offering <strong>Wholesale Rate</strong>{" "}
                                &amp; delivering fresh Uttam Bakery boxes{" "}
                                <strong>kahi bhi, kidhar bhi</strong> — chahe
                                Maharashtra ke kisi bhi shahar ya gaon me ho, ya
                                bulk order ke liye dusre state me!
                            </p>

                            <div className="home-service-points">
                                <article className="home-service-point home-scroll-reveal">
                                    <div className="home-service-point-icon">
                                        <Globe size={20} />
                                    </div>
                                    <div>
                                        <h4>
                                            Anywhere in Maharashtra &amp; Other
                                            States
                                        </h4>
                                        <p>
                                            Full Maharashtra delivery coverage,
                                            plus inter-state supply available
                                            according to bulk order quantity.
                                        </p>
                                    </div>
                                </article>

                                <article className="home-service-point home-scroll-reveal">
                                    <div className="home-service-point-icon">
                                        <Truck size={20} />
                                    </div>
                                    <div>
                                        <h4>
                                            Chhoti Gadi ya Badi Gadi Dispatch
                                        </h4>
                                        <p>
                                            As per your order quantity, aapka
                                            maal{" "}
                                            <strong>Chhoti Gadi (Van)</strong>{" "}
                                            ya{" "}
                                            <strong>Badi Gadi (Truck)</strong>{" "}
                                            me safely bheja jayega.
                                        </p>
                                    </div>
                                </article>

                                <article className="home-service-point home-scroll-reveal">
                                    <div className="home-service-point-icon">
                                        <CheckCircle2 size={20} />
                                    </div>
                                    <div>
                                        <h4>Direct Wholesale Rate Supply</h4>
                                        <p>
                                            Aap order karein! Retail shops,
                                            agencies aur wholesalers ko seedha
                                            fresh stock wholesale rate par milta
                                            hai.
                                        </p>
                                    </div>
                                </article>
                            </div>

                            <div className="home-service-actions">
                                <a
                                    href="tel:7020634766"
                                    className="home-service-cta-primary"
                                >
                                    <Phone size={16} />
                                    Book Order: 7020634766
                                </a>
                                <a
                                    href="tel:9766792451"
                                    className="home-service-cta-secondary"
                                >
                                    <Phone size={16} />
                                    Call: 9766792451
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* SPECIALTIES — CLEAN BOXES + INTERACTIVE PRODUCT GALLERY */}
            <section id="specialties" className="home-section">
                <div className="home-section-inner">
                    <div className="home-section-head">
                        <span>OUR BOXES &amp; PRODUCTS • DELHI WALE SWAD</span>
                        <h3>Signature Box Packs &amp; Fresh Bakery Range</h3>
                    </div>

                    {/* FEATURED PRODUCT BOXES */}
                    <div className="home-boxes-grid">
                        {signatureBoxes.map((box) => (
                            <article
                                className="home-box-card home-scroll-reveal"
                                key={box.title}
                            >
                                <div className="home-box-img-wrap">
                                    <img
                                        src={box.image}
                                        alt={box.title}
                                        className="home-box-img"
                                    />
                                    <button
                                        type="button"
                                        className="home-zoom-chip"
                                        onClick={() => setLightboxProduct(box)}
                                        aria-label={`View ${box.title} larger`}
                                    >
                                        <Eye size={14} />
                                        View
                                    </button>
                                </div>
                                <div className="home-box-body">
                                    <span className="home-card-tag">
                                        {box.tag}
                                    </span>
                                    <h4>{box.title}</h4>
                                    <p>{box.description}</p>
                                </div>
                            </article>
                        ))}
                    </div>

                    {/* INTERACTIVE FILTER TABS */}
                    <div className="home-catalog-header">
                        <div>
                            <h4>Fresh Bakery Toasts, Khari &amp; Cookies</h4>
                            <p className="home-catalog-sub">
                                Click any product card to view full photo
                            </p>
                        </div>

                        <div
                            className="home-category-tabs"
                            role="tablist"
                            aria-label="Filter bakery products"
                        >
                            {categoryTabs.map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeCategory === tab.id}
                                    className={`home-category-tab ${activeCategory === tab.id
                                        ? "active"
                                        : ""
                                        }`}
                                    onClick={() => handleCategorySelect(tab.id)}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="home-products-gallery-grid">
                        {visibleProducts.map((prod) => (
                            <article
                                className="home-gallery-card home-scroll-reveal"
                                key={prod.title}
                            >
                                <div className="home-gallery-img-wrap">
                                    <img
                                        src={prod.image}
                                        alt={prod.title}
                                        className="home-gallery-img"
                                        loading="lazy"
                                    />
                                    <button
                                        type="button"
                                        className="home-zoom-chip"
                                        onClick={() => setLightboxProduct(prod)}
                                        aria-label={`View ${prod.title} larger`}
                                    >
                                        <Eye size={13} />
                                    </button>
                                </div>
                                <div className="home-gallery-body">
                                    <span className="home-card-tag">
                                        {prod.tag}
                                    </span>
                                    <h5>{prod.title}</h5>
                                    <p>{prod.description}</p>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* CONTACT, ADDRESS & BRANCHES */}
            <section id="branches" className="home-section home-section-muted">
                <div className="home-section-inner">
                    <div className="home-cta-banner">
                        <div>
                            <span className="home-cta-kicker">
                                WHOLESALE &amp; BULK BOOKINGS
                            </span>
                            <h3>
                                Order Fresh Uttam Bakery Boxes for Your Shop
                                Today
                            </h3>
                            <p>
                                Direct wholesale prices • Safe van &amp; truck
                                delivery across Maharashtra &amp; other states
                            </p>
                        </div>

                        <div className="home-cta-buttons">
                            <a href="tel:7020634766" className="home-primary-btn">
                                <Phone size={16} />
                                7020634766
                            </a>
                            <a
                                href="tel:9766792451"
                                className="home-cta-outline-btn"
                            >
                                <Phone size={16} />
                                9766792451
                            </a>
                        </div>
                    </div>

                    <div className="home-info-grid">
                        <div className="home-info-box">
                            <MapPin size={22} />
                            <div>
                                <h4>Address &amp; Branches</h4>
                                <p>
                                    Ghatkopar West, Mumbai - 400086
                                    <br />
                                    Active Wholesale &amp; Chembur Branch Supply
                                </p>
                            </div>
                        </div>

                        <div className="home-info-box">
                            <Phone size={22} />
                            <div>
                                <h4>Order &amp; Enquiry</h4>
                                <p>
                                    <a href="tel:7020634766">7020634766</a>
                                    {" | "}
                                    <a href="tel:9766792451">9766792451</a>
                                </p>
                            </div>
                        </div>

                        <div className="home-info-box">
                            <Truck size={22} />
                            <div>
                                <h4>Daily Wholesale Supply</h4>
                                <p>
                                    Fresh production &amp; box-wise dispatch
                                    every day
                                </p>
                            </div>
                        </div>

                        <div className="home-info-box">
                            <Store size={22} />
                            <div>
                                <h4>Staff Management</h4>
                                <p>
                                    Authorized team can open{" "}
                                    <NavLink to="/admin">/admin</NavLink>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* FOOTER */}
            <footer className="home-footer">
                <div className="home-footer-inner">
                    <p className="home-footer-brand">
                        <Clock size={14} />
                        <strong>Uttam Bakery</strong> — Har Chai Ka Perfect
                        Saathi!
                    </p>
                    <p>
                        Ghatkopar West, Mumbai - 400086 • Call: 7020634766 |
                        9766792451 • © {CURRENT_YEAR} All rights reserved.
                    </p>
                </div>
            </footer>

            {/* NATIVE PRODUCT LIGHTBOX DIALOG */}
            <dialog
                ref={dialogRef}
                className="home-lightbox-dialog"
                aria-labelledby="home-lightbox-title"
                onClick={(e) => {
                    if (e.target === dialogRef.current) {
                        setLightboxProduct(null);
                    }
                }}
                onClose={() => setLightboxProduct(null)}
            >
                {lightboxProduct && (
                    <div className="home-lightbox-shell">
                        <div className="home-lightbox-topbar">
                            <span className="home-card-tag" style={{ margin: 0 }}>
                                {lightboxProduct.tag}
                            </span>
                            <button
                                type="button"
                                className="home-lightbox-close"
                                aria-label="Close product preview"
                                onClick={() => setLightboxProduct(null)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="home-lightbox-img-box">
                            <img
                                src={lightboxProduct.image}
                                alt={lightboxProduct.title}
                            />
                        </div>

                        <div className="home-lightbox-info">
                            <h4 id="home-lightbox-title">
                                {lightboxProduct.title}
                            </h4>
                            <p>{lightboxProduct.description}</p>
                        </div>
                    </div>
                )}
            </dialog>
        </div>
    );
};

export default Home;
