
import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
    LayoutDashboard,
    Store,
    Package,
    Truck,
    Users,
    ShoppingCart,
    MapPin,
    TrendingUp,
    Settings,
    LogOut,
    Menu,
    X,
    ChevronRight
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import "../css/Navbar.css";

const Navbar = () => {

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const { session, isChemburOnly, logout } = useAuth();
    const navigate = useNavigate();

    const allMenuItems = [
        { name: "Dashboard", path: "/admin", icon: LayoutDashboard },
        { name: "Bakery", path: "/admin/bakery", icon: Store },
        { name: "Products", path: "/admin/products", icon: Package },
        { name: "Vehicles", path: "/admin/vehicles", icon: Truck },
        { name: "Customers", path: "/admin/customers", icon: Users },
        { name: "Sales", path: "/admin/sales", icon: ShoppingCart },
        { name: "Chembur", path: "/admin/chembur", icon: MapPin },
        { name: "Income", path: "/admin/income", icon: TrendingUp },
        { name: "Settings", path: "/admin/settings", icon: Settings }
    ];

    const menuItems = isChemburOnly
        ? [{ name: "Chembur", path: "/admin/chembur", icon: MapPin }]
        : allMenuItems;

    const displayName = session?.name || "Admin";
    const avatarInitial = displayName.charAt(0).toUpperCase() || "A";
    const roleLabel = isChemburOnly ? "Chembur Branch" : "Administrator";

    const closeSidebar = () => {
        setSidebarOpen(false);
    };

    const handleLogout = () => {
        closeSidebar();
        logout();
        navigate("/admin/login", { replace: true });
    };

    return (
        <>

            {/* TOP NAVBAR */}

            <header className="navbar">

                <div className="navbar-left">

                    <button
                        className="menu-toggle"
                        onClick={() => setSidebarOpen(!sidebarOpen)}
                    >
                        <Menu size={23} />
                    </button>

                    <div className="brand">

                        <div className="brand-logo">
                            U
                        </div>

                        <div className="brand-text">
                            <h2>Uttam Bakery</h2>
                            <span>Management System</span>
                        </div>

                    </div>

                </div>

                <div className="navbar-right">

                    <div className="admin-info">

                        <div className="admin-avatar">
                            {avatarInitial}
                        </div>

                        <div className="admin-details">
                            <h4>{displayName}</h4>
                            <span>{roleLabel}</span>
                        </div>

                    </div>

                </div>

            </header>


            {/* MOBILE OVERLAY */}

            {sidebarOpen && (
                <div
                    className="sidebar-overlay"
                    onClick={closeSidebar}
                />
            )}


            {/* SIDEBAR */}

            <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>

                <div className="sidebar-heading">

                    <span>MAIN MENU</span>

                    <button
                        className="sidebar-close"
                        onClick={closeSidebar}
                    >
                        <X size={21} />
                    </button>

                </div>


                <nav className="sidebar-nav">

                    {menuItems.map((item) => {

                        const Icon = item.icon;

                        return (

                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path === "/admin"}
                                className={({ isActive }) =>
                                    `sidebar-link ${isActive ? "active" : ""}`
                                }
                                onClick={closeSidebar}
                            >

                                <Icon
                                    className="sidebar-icon"
                                    size={20}
                                    strokeWidth={2}
                                />

                                <span>{item.name}</span>

                                <ChevronRight
                                    className="link-arrow"
                                    size={16}
                                />

                            </NavLink>

                        );

                    })}

                </nav>


                {/* SIDEBAR BOTTOM */}

                <div className="sidebar-bottom">

                    <div className="sidebar-footer-card">
                        <div className="footer-logo">U</div>
                        <div>
                            <h4>Uttam Bakery</h4>
                            <span>
                                {isChemburOnly
                                    ? "Chembur Workspace"
                                    : "Admin Workspace"}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="logout-btn"
                        onClick={handleLogout}
                    >

                        <LogOut size={19} />

                        <span>Logout</span>

                    </button>

                </div>

            </aside>

        </>
    );
};

export default Navbar;
