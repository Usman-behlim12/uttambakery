
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Routes, Route, NavLink, Navigate } from "react-router-dom";

import {
  Store,
  Package,
  Truck,
  Users,
  ShoppingCart,
  MapPin,
  Settings,
  ArrowUpRight,
  LayoutDashboard,
  Building2,
  RefreshCw,
  Boxes,
  TrendingUp
} from "lucide-react";

import { useAuth } from "./context/AuthContext";
import { authFetch } from "./utils/auth";
import {
  groupVehicleEntries,
  parseBoxWeightInKg
} from "./utils/vehicleSlipPdf";
import { syncPermanentVehicleHistory } from "./utils/vehicleStock";
import Home from "./components/Home";
import Navbar from "./components/Navbar";
import Login from "./components/Login";
import Bakery from "./components/Bakery";
import Product from "./components/Product";
import Vehicle from "./components/Vehicle";
import Client from "./components/Client";
import ClientDetail from "./components/ClientDetail";
import Sales from "./components/Sales";
import Chembur from "./components/Chembur";
import Income from "./components/Income";
import IncomeClientDetail from "./components/IncomeClientDetail";

import "../src/App.css";

const VEHICLE_STOCK_API_URL = "http://localhost:8081/api/vehicle/showAll";

const Dashboard = () => {
  const [vehicles, setVehicles] = useState([]);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState("");

  const fetchVehicleStock = useCallback(async () => {
    try {
      setStockLoading(true);
      setStockError("");
      const response = await authFetch(VEHICLE_STOCK_API_URL);
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to fetch live vehicle stock");
      }

      const list = Array.isArray(result)
        ? result
        : Array.isArray(result?.data)
          ? result.data
          : [];
      setVehicles(list);
      syncPermanentVehicleHistory(list);
    } catch (error) {
      console.error("Dashboard Vehicle Stock Error:", error);
      setStockError(error.message || "Unable to load vehicle stock");
    } finally {
      setStockLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadInitialStock = async () => {
      try {
        const response = await authFetch(VEHICLE_STOCK_API_URL);
        const result = await response.json();
        if (cancelled) return;

        if (!response.ok) {
          throw new Error(result.message || "Failed to fetch live vehicle stock");
        }

        const list = Array.isArray(result)
          ? result
          : Array.isArray(result?.data)
            ? result.data
            : [];
        setVehicles(list);
        syncPermanentVehicleHistory(list);
      } catch (error) {
        if (!cancelled) {
          console.error("Dashboard Vehicle Stock Error:", error);
          setStockError(error.message || "Unable to load vehicle stock");
        }
      } finally {
        if (!cancelled) {
          setStockLoading(false);
        }
      }
    };

    loadInitialStock();

    return () => {
      cancelled = true;
    };
  }, []);

  const stockSummary = useMemo(() => {
    const activeGroups = groupVehicleEntries(vehicles);
    const byType = new Map();
    let totalBoxes = 0;
    let totalWeightKg = 0;

    for (const item of vehicles) {
      const stock = Number(item?.stock) || 0;
      if (stock <= 0) continue;

      const rawName = (item?.type || item?.product?.name || "Other Product")
        .toString()
        .trim();
      const key = rawName.toLowerCase();
      const unitWeightKg = item?.product
        ? parseBoxWeightInKg(item.product.weightofbox)
        : 0;
      const itemWeightKg = stock * unitWeightKg;

      if (!byType.has(key)) {
        byType.set(key, {
          key,
          name: rawName,
          boxes: 0,
          weightKg: 0,
          driverSet: new Set()
        });
      }

      const bucket = byType.get(key);
      bucket.boxes += stock;
      bucket.weightKg += itemWeightKg;
      if (item?.driverName) {
        bucket.driverSet.add(item.driverName.trim().toLowerCase());
      }

      totalBoxes += stock;
      totalWeightKg += itemWeightKg;
    }

    const productCards = Array.from(byType.values())
      .map((entry) => ({
        key: entry.key,
        name: entry.name,
        boxes: entry.boxes,
        weightKg: entry.weightKg,
        vehicleCount: entry.driverSet.size || 1
      }))
      .sort((a, b) => b.boxes - a.boxes || a.name.localeCompare(b.name));

    return {
      productCards,
      totalBoxes,
      totalWeightKg,
      activeVehicleCount: activeGroups.length
    };
  }, [vehicles]);

  const dashboardCards = [
    {
      title: "Bakery Management",
      description: "Manage bakery details, owners and contact information.",
      path: "/admin/bakery",
      icon: Store,
      color: "#2563eb",
      bg: "#eff6ff"
    },
    {
      title: "Products Management",
      description: "Manage bakery products, product names and details.",
      path: "/admin/products",
      icon: Package,
      color: "#0891b2",
      bg: "#ecfeff"
    },
    {
      title: "Vehicle Management",
      description: "Manage vehicles, drivers and incoming goods.",
      path: "/admin/vehicles",
      icon: Truck,
      color: "#d97706",
      bg: "#fffbeb"
    },
    {
      title: "Clients Management",
      description: "Manage customers, product rates and client details.",
      path: "/admin/customers",
      icon: Users,
      color: "#7c3aed",
      bg: "#f5f3ff"
    },
    {
      title: "Sales Management",
      description: "Access and manage your sales records.",
      path: "/admin/sales",
      icon: ShoppingCart,
      color: "#059669",
      bg: "#ecfdf5"
    },
    {
      title: "Chembur Branch",
      description: "Manage Chembur branch deliveries, slips and orders.",
      path: "/admin/chembur",
      icon: MapPin,
      color: "#0d9488",
      bg: "#f0fdfa"
    },
    {
      title: "Income & Profit",
      description: "Calculate sales profit and track today's client earnings.",
      path: "/admin/income",
      icon: TrendingUp,
      color: "#16a34a",
      bg: "#dcfce7"
    },
    {
      title: "Settings",
      description: "Manage application settings and preferences.",
      path: "/admin/settings",
      icon: Settings,
      color: "#64748b",
      bg: "#f1f5f9"
    }
  ];

  return (
    <div className="dashboard">

      {/* Welcome Section */}

      <div className="dashboard-welcome">

        <div>
          <span className="welcome-label">
            <LayoutDashboard size={15} />
            ADMIN DASHBOARD
          </span>

          <h1>Welcome to Uttam Bakery</h1>

          <p>
            Manage your bakery operations from one place.
            Track products, vehicles, clients and more.
          </p>
        </div>

        <div className="welcome-icon">
          <Building2 size={65} strokeWidth={1.3} />
        </div>

      </div>


      {/* Current Live Gaadi Stock Section */}

      <section className="dashboard-stock-section" aria-label="Current live vehicle stock">
        <div className="section-heading dashboard-stock-heading">
          <div>
            <h2>Current Gaadi Stock (Live)</h2>
            <p>
              Remaining product-wise boxes currently loaded across active vehicles.
            </p>
          </div>

          <div className="dashboard-stock-actions">
            <span className="module-count">
              {stockSummary.activeVehicleCount}{" "}
              {stockSummary.activeVehicleCount === 1 ? "Active Gaadi" : "Active Gaadis"}
            </span>

            <button
              type="button"
              className="stock-refresh-btn"
              onClick={fetchVehicleStock}
              disabled={stockLoading}
            >
              <RefreshCw size={14} className={stockLoading ? "spin-icon" : ""} />
              Refresh
            </button>

            <NavLink to="/admin/vehicles" className="stock-manage-link">
              View Vehicles
              <ArrowUpRight size={14} />
            </NavLink>
          </div>
        </div>

        {stockLoading && vehicles.length === 0 ? (
          <div className="dashboard-stock-empty">
            Loading current vehicle stock...
          </div>
        ) : stockError && vehicles.length === 0 ? (
          <div className="dashboard-stock-empty dashboard-stock-error">
            <span>{stockError}</span>
            <button
              type="button"
              className="stock-refresh-btn"
              onClick={fetchVehicleStock}
            >
              Retry
            </button>
          </div>
        ) : stockSummary.productCards.length === 0 ? (
          <div className="dashboard-stock-empty">
            <div>
              <strong>No Active Gaadi Stock Available</strong>
              <p>Add a new vehicle entry to see live product-wise boxes here.</p>
            </div>
            <NavLink to="/admin/vehicles" className="stock-add-link">
              Add Vehicle Stock
              <ArrowUpRight size={15} />
            </NavLink>
          </div>
        ) : (
          <div className="dashboard-stock-grid">
            {stockSummary.productCards.map((item, idx) => (
              <article
                key={item.key}
                className={`dashboard-stock-card stock-color-${idx % 6}`}
              >
                <div className="stock-card-top">
                  <span className="stock-type-pill" title={item.name}>
                    {item.name}
                  </span>
                  <span className="stock-card-icon">
                    <Package size={18} />
                  </span>
                </div>

                <div className="stock-card-value">
                  <strong>{item.boxes}</strong>
                  <span>Boxes</span>
                </div>

                <div className="stock-card-foot">
                  <span>{item.weightKg.toFixed(2)} kg</span>
                  <span>
                    {item.vehicleCount}{" "}
                    {item.vehicleCount === 1 ? "Gaadi" : "Gaadis"}
                  </span>
                </div>
              </article>
            ))}

            {/* Total Box Card right after individual product type cards */}
            <article className="dashboard-stock-card stock-total-card">
              <div className="stock-card-top">
                <span className="stock-type-pill">Total Stock</span>
                <span className="stock-card-icon">
                  <Boxes size={18} />
                </span>
              </div>

              <div className="stock-card-value">
                <strong>{stockSummary.totalBoxes}</strong>
                <span>Total Boxes</span>
              </div>

              <div className="stock-card-foot">
                <span>{stockSummary.totalWeightKg.toFixed(2)} kg</span>
                <span>
                  {stockSummary.productCards.length}{" "}
                  {stockSummary.productCards.length === 1 ? "Type" : "Types"}
                </span>
              </div>
            </article>
          </div>
        )}
      </section>


      {/* Dashboard Heading */}

      <div className="section-heading">
        <div>
          <h2>Management Modules</h2>
          <p>Select a module to manage your business.</p>
        </div>

        <span className="module-count">
          {dashboardCards.length} Modules
        </span>
      </div>


      {/* Dashboard Cards */}

      <div className="dashboard-grid">

        {dashboardCards.map((card) => {

          const Icon = card.icon;

          return (

            <NavLink
              to={card.path}
              key={card.path}
              className="dashboard-card"
              style={{
                "--card-color": card.color,
                "--card-bg": card.bg
              }}
            >

              <div className="dashboard-card-top">

                <div className="dashboard-card-icon">
                  <Icon size={25} strokeWidth={2} />
                </div>

                <ArrowUpRight
                  size={21}
                  className="dashboard-arrow"
                />

              </div>

              <div className="dashboard-card-content">

                <h3>{card.title}</h3>

                <p>{card.description}</p>

              </div>

              <div className="dashboard-card-footer">
                Open Module
                <ArrowUpRight size={16} />
              </div>

            </NavLink>

          );

        })}

      </div>


      {/* Bottom Section */}

      <div className="dashboard-bottom">

        <div className="bottom-info">
          <div className="bottom-info-icon">
            <Store size={22} />
          </div>

          <div>
            <h3>Uttam Bakery Management System</h3>
            <p>
              Your centralized workspace for bakery operations.
            </p>
          </div>
        </div>

        <span className="system-status">
          <span></span>
          Admin Panel
        </span>

      </div>

    </div>
  );
};


const SettingsPage = () => (
  <div className="placeholder-page">
    <Settings size={45} />
    <h2>Application Settings</h2>
    <p>Settings module is ready for development.</p>
  </div>
);


const AdminRoutes = () => {
  const { isAuthenticated, isChemburOnly } = useAuth();

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="login" element={<Login />} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    );
  }

  if (isChemburOnly) {
    return (
      <>
        <Navbar />

        <main className="main-content">
          <Routes>
            <Route path="chembur" element={<Chembur />} />
            <Route path="*" element={<Navigate to="/admin/chembur" replace />} />
          </Routes>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="main-content">

        <Routes>

          <Route index element={<Dashboard />} />

          <Route path="bakery" element={<Bakery />} />

          <Route path="products" element={<Product />} />

          <Route path="vehicles" element={<Vehicle />} />

          <Route path="customers" element={<Client />} />

          <Route path="customers/:clientId" element={<ClientDetail />} />

          <Route path="sales" element={<Sales />} />

          <Route path="chembur" element={<Chembur />} />

          <Route path="income" element={<Income />} />

          <Route path="income/client/:clientKey" element={<IncomeClientDetail />} />

          <Route path="settings" element={<SettingsPage />} />

          <Route path="login" element={<Navigate to="/admin" replace />} />

          <Route path="*" element={<Navigate to="/admin" replace />} />

        </Routes>

      </main>
    </>
  );
};


function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin/*" element={<AdminRoutes />} />
      <Route path="/login" element={<Navigate to="/admin/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
