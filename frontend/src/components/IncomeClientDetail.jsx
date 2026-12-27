import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    IndianRupee,
    MapPin,
    Package,
    Phone,
    RefreshCw,
    TrendingUp,
    Wallet
} from "lucide-react";
import "../css/Vehicle.css";
import "../css/Client.css";
import "../css/Income.css";
import ModuleFilterBar from "./ModuleFilterBar";
import { authFetch } from "../utils/auth";
import { getClientIdentityKey } from "../utils/salesSlipPdf";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText,
    toLocalDateString
} from "../utils/filters";

const INCOME_API_URL = "http://localhost:8081/api/income";

const extractArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
};

const formatCurrency = (val) => `₹${(Number(val) || 0).toFixed(2)}`;

const IncomeClientDetail = () => {
    const { clientKey: encodedClientKey } = useParams();
    const clientKey = decodeURIComponent(encodedClientKey || "");
    const navigate = useNavigate();

    const [incomes, setIncomes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [todayStr] = useState(() => toLocalDateString(new Date()));

    const [searchQuery, setSearchQuery] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const fetchIncomes = async () => {
        try {
            setLoading(true);
            const response = await authFetch(`${INCOME_API_URL}/showAll`);
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch income records");
            }
            setIncomes(extractArray(result));
        } catch (error) {
            console.error("Client Income Detail Error:", error);
            alert(error.message || "Failed to load client profit data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        const initLoad = async () => {
            try {
                const response = await authFetch(`${INCOME_API_URL}/showAll`);
                const result = await response.json();
                if (!cancelled && response.ok) {
                    setIncomes(extractArray(result));
                }
            } catch (error) {
                console.error("Client Income Initial Load Error:", error);
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };
        initLoad();
        return () => {
            cancelled = true;
        };
    }, [clientKey]);

    const clientIncomes = useMemo(
        () =>
            incomes.filter((inc) => {
                const client = inc?.delivery?.client;
                if (!client) return false;
                const key =
                    getClientIdentityKey(client) ||
                    `client-${client.id || inc.id}`;
                return key === clientKey;
            }),
        [incomes, clientKey]
    );

    const primaryClient = clientIncomes[0]?.delivery?.client || null;

    const filteredIncomes = useMemo(
        () =>
            clientIncomes.filter((inc) => {
                const delivery = inc.delivery || {};
                const productName = delivery.product?.name || "";
                if (
                    !matchesDateRange(
                        inc.createdAt || delivery.createdAt,
                        dateFrom,
                        dateTo
                    )
                ) {
                    return false;
                }
                return matchesSearchQuery(searchQuery, [
                    inc.id,
                    delivery.id,
                    productName,
                    delivery.deliveredBy
                ]);
            }),
        [clientIncomes, dateFrom, dateTo, searchQuery]
    );

    const summary = useMemo(() => {
        let todayProfit = 0;
        let todayBoxes = 0;
        let totalProfit = 0;
        let totalRevenue = 0;
        let totalCost = 0;
        let totalBoxes = 0;

        const productMap = new Map();

        for (const inc of filteredIncomes) {
            const rev = Number(inc.totalRevenue) || 0;
            const cost = Number(inc.totalCost) || 0;
            const profit = Number(inc.profit) || 0;
            const boxes = Number(inc.boxes) || 0;
            const dateStr = toLocalDateString(
                inc.createdAt || inc.delivery?.createdAt
            );

            totalRevenue += rev;
            totalCost += cost;
            totalProfit += profit;
            totalBoxes += boxes;

            if (dateStr === todayStr) {
                todayProfit += profit;
                todayBoxes += boxes;
            }

            const prodName =
                inc.delivery?.product?.name ||
                `Product #${inc.delivery?.product?.id || "-"}`;
            const prodKey = normalizeFilterText(prodName);
            if (!productMap.has(prodKey)) {
                productMap.set(prodKey, {
                    key: prodKey,
                    name: prodName,
                    boxes: 0,
                    revenue: 0,
                    cost: 0,
                    profit: 0
                });
            }
            const bucket = productMap.get(prodKey);
            bucket.boxes += boxes;
            bucket.revenue += rev;
            bucket.cost += cost;
            bucket.profit += profit;
        }

        const productBreakdown = Array.from(productMap.values()).sort(
            (a, b) => b.profit - a.profit
        );

        return {
            todayProfit,
            todayBoxes,
            totalProfit,
            totalRevenue,
            totalCost,
            totalBoxes,
            productBreakdown
        };
    }, [filteredIncomes, todayStr]);

    const handleDeleteIncome = async (income) => {
        if (
            !window.confirm(
                `Delete income record #${income.id} (Profit: ${formatCurrency(
                    income.profit
                )})?`
            )
        ) {
            return;
        }

        try {
            const response = await authFetch(
                `${INCOME_API_URL}/delete/${income.id}`,
                { method: "DELETE" }
            );
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || "Failed to delete income");
            }
            alert(result.message || "Income deleted successfully");
            await fetchIncomes();
        } catch (error) {
            alert(error.message);
        }
    };

    const hasActiveFilters = Boolean(
        searchQuery.trim() || dateFrom || dateTo
    );

    const clearFilters = () => {
        setSearchQuery("");
        setDateFrom("");
        setDateTo("");
    };

    if (loading) {
        return (
            <div className="income-container">
                <div className="client-detail-empty-card">
                    Loading client profit details...
                </div>
            </div>
        );
    }

    if (!primaryClient && clientIncomes.length === 0) {
        return (
            <div className="income-container">
                <div className="client-detail-empty-card">
                    <h3>No Profit Records Found for Client</h3>
                    <p>
                        All income entries for this client may have been deleted
                        or none exist yet.
                    </p>
                    <button
                        type="button"
                        className="client-back-btn"
                        onClick={() => navigate("/admin/income")}
                    >
                        <ArrowLeft size={16} />
                        Back to Income
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="income-container">
            <div className="client-detail-topbar">
                <button
                    type="button"
                    className="client-back-btn"
                    onClick={() => navigate("/admin/income")}
                >
                    <ArrowLeft size={16} />
                    Back to Income
                </button>

                <button
                    type="button"
                    className="client-refresh-btn"
                    onClick={fetchIncomes}
                >
                    <RefreshCw size={14} />
                    Refresh
                </button>
            </div>

            <div className="client-profile-banner">
                <div className="client-profile-main">
                    <div className="client-avatar-lg">
                        {(primaryClient?.name || "C").charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h2>{primaryClient?.name || "Client Profit Ledger"}</h2>
                        <div className="client-profile-meta">
                            <span>
                                <Phone size={14} />
                                {primaryClient?.number || "-"}
                            </span>
                            <span>
                                <MapPin size={14} />
                                {primaryClient?.address || "-"}
                            </span>
                        </div>
                    </div>
                </div>

                <span className="income-count">
                    Total Saved Entries: {clientIncomes.length}
                </span>
            </div>

            {/* KPI CARDS */}
            <section
                className="income-kpi-grid"
                aria-label="Client income summary"
            >
                <div className="income-kpi-card income-kpi-profit">
                    <div className="income-kpi-icon">
                        <TrendingUp size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Today&apos;s Profit (This Client)
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(summary.todayProfit)}
                        </strong>
                        <small className="income-kpi-sub">
                            {summary.todayBoxes} Boxes settled today
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-overall">
                    <div className="income-kpi-icon">
                        <Package size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Filtered Total Profit
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(summary.totalProfit)}
                        </strong>
                        <small className="income-kpi-sub">
                            Across {summary.totalBoxes} Boxes
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-revenue">
                    <div className="income-kpi-icon">
                        <IndianRupee size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Total Selling Revenue
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(summary.totalRevenue)}
                        </strong>
                        <small className="income-kpi-sub">
                            {filteredIncomes.length} income entries
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-cost">
                    <div className="income-kpi-icon">
                        <Wallet size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">Total Cost</span>
                        <strong className="income-kpi-value">
                            {formatCurrency(summary.totalCost)}
                        </strong>
                        <small className="income-kpi-sub">
                            Purchase cost total
                        </small>
                    </div>
                </div>
            </section>

            {/* GLOBAL + DATE FILTER */}
            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Global search (product, delivery #, delivered by, or ID)..."
                dateRange={{
                    fromValue: dateFrom,
                    toValue: dateTo,
                    onFromChange: setDateFrom,
                    onToChange: setDateTo
                }}
                hasActiveFilters={hasActiveFilters}
                onClear={clearFilters}
                summaryText={`${filteredIncomes.length}/${clientIncomes.length} Entries • Profit: ${formatCurrency(
                    summary.totalProfit
                )}`}
            />

            {/* PRODUCT-WISE PROFIT BREAKDOWN */}
            <section className="income-client-profit-card">
                <div className="income-section-head">
                    <div>
                        <div className="income-section-title">
                            <Package size={19} />
                            <h3>Product-Wise Profit Breakdown</h3>
                        </div>
                        <p className="income-section-sub">
                            Separate product profit earned from{" "}
                            {primaryClient?.name || "this client"}.
                        </p>
                    </div>
                </div>

                {summary.productBreakdown.length === 0 ? (
                    <div className="income-empty-box">
                        No product profit data matches your filter.
                    </div>
                ) : (
                    <div className="income-client-cards-grid">
                        {summary.productBreakdown.map((prod) => (
                            <article
                                key={prod.key}
                                className="income-client-card"
                            >
                                <div className="income-client-card-top">
                                    <div>
                                        <h4 className="income-client-name">
                                            {prod.name}
                                        </h4>
                                        <span className="income-client-meta">
                                            {prod.boxes} Boxes Sold
                                        </span>
                                    </div>
                                    <span
                                        className={`income-client-profit-pill ${
                                            prod.profit >= 0
                                                ? "profit-positive"
                                                : "profit-negative"
                                        }`}
                                    >
                                        {prod.profit >= 0 ? "+" : ""}
                                        {formatCurrency(prod.profit)}
                                    </span>
                                </div>

                                <div className="income-client-card-stats">
                                    <div>
                                        <span>Boxes</span>
                                        <strong>{prod.boxes}</strong>
                                    </div>
                                    <div>
                                        <span>Revenue</span>
                                        <strong>
                                            {formatCurrency(prod.revenue)}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Cost</span>
                                        <strong>
                                            {formatCurrency(prod.cost)}
                                        </strong>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {/* COMPLETE CLIENT INCOME HISTORY TABLE */}
            <div className="vehicle-table-card">
                <div className="table-heading">
                    <h3>
                        All Income &amp; Profit History —{" "}
                        {primaryClient?.name || "Client"}
                    </h3>
                </div>

                <div className="table-responsive">
                    <table className="vehicle-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Delivery #</th>
                                <th>Product</th>
                                <th>Delivered By</th>
                                <th>Boxes</th>
                                <th>Selling Rate</th>
                                <th>Cost Price</th>
                                <th>Revenue</th>
                                <th>Total Cost</th>
                                <th>Profit (₹)</th>
                                <th>Saved At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredIncomes.length === 0 ? (
                                <tr>
                                    <td colSpan="12">
                                        No income records match your filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredIncomes.map((inc) => {
                                    const delivery = inc.delivery || {};
                                    const profitVal = Number(inc.profit) || 0;

                                    return (
                                        <tr key={inc.id}>
                                            <td>{inc.id}</td>
                                            <td>#{delivery.id || "-"}</td>
                                            <td>
                                                <strong>
                                                    {delivery.product?.name ||
                                                        "-"}
                                                </strong>
                                            </td>
                                            <td>
                                                {delivery.deliveredBy || "-"}
                                            </td>
                                            <td>
                                                <strong>{inc.boxes}</strong>
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    inc.sellingRatePerBox
                                                )}
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    inc.costPricePerBox
                                                )}
                                            </td>
                                            <td>
                                                {formatCurrency(
                                                    inc.totalRevenue
                                                )}
                                            </td>
                                            <td>
                                                {formatCurrency(inc.totalCost)}
                                            </td>
                                            <td>
                                                <span
                                                    className={`income-client-profit-pill ${
                                                        profitVal >= 0
                                                            ? "profit-positive"
                                                            : "profit-negative"
                                                    }`}
                                                >
                                                    {profitVal >= 0 ? "+" : ""}
                                                    {formatCurrency(profitVal)}
                                                </span>
                                            </td>
                                            <td>
                                                {inc.createdAt
                                                    ? new Date(
                                                          inc.createdAt
                                                      ).toLocaleString("en-IN")
                                                    : "-"}
                                            </td>
                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        type="button"
                                                        className="delete-btn"
                                                        onClick={() =>
                                                            handleDeleteIncome(
                                                                inc
                                                            )
                                                        }
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default IncomeClientDetail;
