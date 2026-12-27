import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Calendar,
    Download,
    Eye,
    History,
    IndianRupee,
    MapPin,
    Package,
    Phone,
    Printer,
    RefreshCw,
    Truck,
    X
} from "lucide-react";
import "../css/Vehicle.css";
import "../css/Client.css";
import { authFetch } from "../utils/auth";
import {
    downloadDeliverySlipPdf,
    getClientIdentityKey
} from "../utils/salesSlipPdf";
import {
    buildClientMonthlyLedger,
    downloadClientMonthlyStatementPdf,
    filterDeliveriesForClient
} from "../utils/clientLedger";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText
} from "../utils/filters";
import SalesSlipModal from "./SalesSlipModal";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";

const CLIENT_API_URL = "http://localhost:8081/api/clients/showAll";
const DELIVERY_API_URL = "http://localhost:8081/api/delivery/showAll";
const PRODUCT_API_URL = "http://localhost:8081/api/products/showAll";

const extractArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.clients)) return payload.clients;
    if (Array.isArray(payload?.products)) return payload.products;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
};

const ClientDetail = () => {
    const { clientId } = useParams();
    const navigate = useNavigate();

    const [clients, setClients] = useState([]);
    const [deliveries, setDeliveries] = useState([]);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [slipModalGroup, setSlipModalGroup] = useState(null);
    const [selectedArchiveMonth, setSelectedArchiveMonth] = useState(null);

    const [searchQuery, setSearchQuery] = useState("");
    const [productFilter, setProductFilter] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const fetchLedgerData = async () => {
        try {
            setLoading(true);
            const [clientsRes, deliveriesRes, productsRes] = await Promise.all([
                authFetch(CLIENT_API_URL),
                authFetch(DELIVERY_API_URL),
                authFetch(PRODUCT_API_URL)
            ]);

            if (!clientsRes.ok) {
                throw new Error("Failed to fetch client details");
            }
            if (!deliveriesRes.ok) {
                throw new Error("Failed to fetch delivery records");
            }

            const [clientsJson, deliveriesJson, productsJson] = await Promise.all([
                clientsRes.json(),
                deliveriesRes.json(),
                productsRes.ok ? productsRes.json() : Promise.resolve([])
            ]);

            setClients(extractArray(clientsJson));
            setDeliveries(extractArray(deliveriesJson));
            setProducts(extractArray(productsJson));
        } catch (error) {
            console.error("Client Detail Fetch Error:", error);
            alert(error.message || "Error loading client ledger");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLedgerData();
    }, [clientId]);

    // Find the full client group matching :clientId
    const clientGroup = useMemo(() => {
        const target = clients.find((c) => String(c.id) === String(clientId));
        if (!target) return [];

        const targetKey = getClientIdentityKey(target);
        return clients.filter((c) => getClientIdentityKey(c) === targetKey);
    }, [clients, clientId]);

    const primaryClient = clientGroup[0] || null;
    const clientKey = primaryClient ? getClientIdentityKey(primaryClient) : "";

    const clientDeliveries = useMemo(
        () => filterDeliveriesForClient(deliveries, clientGroup),
        [deliveries, clientGroup]
    );

    const ledger = useMemo(
        () => buildClientMonthlyLedger(clientDeliveries, clientKey, products),
        [clientDeliveries, clientKey, products]
    );

    const { currentMonthLabel, currentSummary, pastMonths } = ledger;

    const ledgerProductOptions = useMemo(() => {
        const seen = new Map();
        for (const p of currentSummary.productBreakdown || []) {
            const name = (p.productName || "").trim();
            if (!name) continue;
            const key = normalizeFilterText(name);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: name });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [currentSummary.productBreakdown]);

    const filteredCurrentDeliveries = useMemo(
        () =>
            (currentSummary.groupedDeliveries || []).filter((group) => {
                if (
                    productFilter &&
                    !(group.items || []).some(
                        (item) =>
                            normalizeFilterText(item?.metrics?.productLabel) ===
                            productFilter
                    )
                ) {
                    return false;
                }
                if (!matchesDateRange(group.primary?.createdAt, dateFrom, dateTo)) {
                    return false;
                }
                const itemLabels = (group.items || []).map(
                    (item) => item?.metrics?.productLabel
                );
                return matchesSearchQuery(searchQuery, [
                    group.primary?.id,
                    group.primary?.deliveredBy,
                    ...itemLabels
                ]);
            }),
        [currentSummary.groupedDeliveries, productFilter, dateFrom, dateTo, searchQuery]
    );

    const filteredTotals = useMemo(
        () =>
            filteredCurrentDeliveries.reduce(
                (acc, g) => ({
                    boxes: acc.boxes + (Number(g.totalBoxes) || 0),
                    amount: acc.amount + (Number(g.totalAmount) || 0)
                }),
                { boxes: 0, amount: 0 }
            ),
        [filteredCurrentDeliveries]
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() || productFilter || dateFrom || dateTo
    );
    const clearFilters = () => {
        setSearchQuery("");
        setProductFilter("");
        setDateFrom("");
        setDateTo("");
    };

    if (loading) {
        return (
            <div className="client-container">
                <div className="client-detail-empty-card">
                    Loading client ledger...
                </div>
            </div>
        );
    }

    if (!primaryClient) {
        return (
            <div className="client-container">
                <div className="client-detail-empty-card">
                    <h3>Client Not Found</h3>
                    <p>This client may have been deleted or does not exist.</p>
                    <button
                        type="button"
                        className="client-back-btn"
                        onClick={() => navigate("/admin/customers")}
                    >
                        <ArrowLeft size={16} />
                        Back to Clients
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="client-container">
            {/* TOP NAVIGATION & CLIENT PROFILE HEADER */}
            <div className="client-detail-topbar">
                <button
                    type="button"
                    className="client-back-btn"
                    onClick={() => navigate("/admin/customers")}
                >
                    <ArrowLeft size={16} />
                    All Clients
                </button>

                <div className="client-detail-top-actions">
                    <button
                        type="button"
                        className="client-refresh-btn"
                        onClick={fetchLedgerData}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        className="client-statement-btn"
                        onClick={() =>
                            downloadClientMonthlyStatementPdf(
                                primaryClient,
                                currentSummary
                            )
                        }
                    >
                        <Download size={15} />
                        Month Statement PDF
                    </button>
                </div>
            </div>

            <div className="client-profile-banner">
                <div className="client-profile-main">
                    <div className="client-avatar-lg">
                        {(primaryClient.name || "C").charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h2>{primaryClient.name}</h2>
                        <div className="client-profile-meta">
                            <span>
                                <Phone size={14} />
                                {primaryClient.number || "-"}
                            </span>
                            <span>
                                <MapPin size={14} />
                                {primaryClient.address || "-"}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="client-rate-pills">
                    {clientGroup.map((row) => (
                        <span key={row.id} className="client-rate-chip">
                            {row.product?.name || `Product #${row.product?.id}`}{" "}
                            • ₹{row.rate}
                        </span>
                    ))}
                </div>
            </div>

            {/* 4 SUMMARY CARDS FOR CURRENT MONTH */}
            <section className="client-kpi-grid" aria-label="Current month summary">
                <div className="client-kpi-card kpi-purple">
                    <div className="kpi-icon-box">
                        <Calendar size={20} />
                    </div>
                    <div>
                        <span className="kpi-label">Active Billing Month</span>
                        <strong className="kpi-value">{currentMonthLabel}</strong>
                        <small className="kpi-sub">
                            Auto-resets every 1st of month
                        </small>
                    </div>
                </div>

                <div className="client-kpi-card kpi-amber">
                    <div className="kpi-icon-box">
                        <Package size={20} />
                    </div>
                    <div>
                        <span className="kpi-label">Boxes Sold (This Month)</span>
                        <strong className="kpi-value">
                            {currentSummary.totalBoxes} Boxes
                        </strong>
                        <small className="kpi-sub">
                            Total Weight: {currentSummary.totalWeightKg.toFixed(2)} kg
                        </small>
                    </div>
                </div>

                <div className="client-kpi-card kpi-green">
                    <div className="kpi-icon-box">
                        <IndianRupee size={20} />
                    </div>
                    <div>
                        <span className="kpi-label">Total Payment (This Month)</span>
                        <strong className="kpi-value">
                            ₹{currentSummary.totalAmount.toFixed(2)}
                        </strong>
                        <small className="kpi-sub">
                            Current month cumulative billing
                        </small>
                    </div>
                </div>

                <div className="client-kpi-card kpi-blue">
                    <div className="kpi-icon-box">
                        <Truck size={20} />
                    </div>
                    <div>
                        <span className="kpi-label">Deliveries (This Month)</span>
                        <strong className="kpi-value">
                            {currentSummary.deliveryCount}{" "}
                            {currentSummary.deliveryCount === 1 ? "Slip" : "Slips"}
                        </strong>
                        <small className="kpi-sub">
                            {currentSummary.productBreakdown.length} Product Types
                        </small>
                    </div>
                </div>
            </section>

            {/* PRODUCT TYPE-WISE SOLD CARDS (THIS MONTH) */}
            <section className="client-section-card">
                <div className="client-section-head">
                    <div>
                        <h3>
                            Product-Wise Sales ({currentMonthLabel})
                        </h3>
                        <p>
                            How many boxes of each product type sold &amp; payment
                            total for this month.
                        </p>
                    </div>
                </div>

                {currentSummary.productBreakdown.length === 0 ? (
                    <div className="client-empty-inline">
                        No products sold to {primaryClient.name} in{" "}
                        {currentMonthLabel} yet.
                    </div>
                ) : (
                    <div className="client-type-cards-grid">
                        {currentSummary.productBreakdown.map((prod) => (
                            <div
                                key={prod.productKey}
                                className={`client-type-card ${
                                    prod.boxes > 0 ? "client-type-card-active" : ""
                                }`}
                            >
                                <div className="client-type-card-top">
                                    <h4>{prod.productName}</h4>
                                    <span className="type-weight-badge">
                                        {prod.totalWeightKg.toFixed(2)} kg
                                    </span>
                                </div>
                                <div className="client-type-metrics">
                                    <div>
                                        <span>Boxes Sold</span>
                                        <strong>{prod.boxes} Boxes</strong>
                                    </div>
                                    <div>
                                        <span>Total Payment</span>
                                        <strong className="type-amount">
                                            ₹{prod.totalAmount.toFixed(2)}
                                        </strong>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* CURRENT MONTH DELIVERIES LEDGER */}
            <section className="client-section-card">
                <div className="client-section-head">
                    <div>
                        <h3>
                            {currentMonthLabel} — Supply &amp; Delivery History
                        </h3>
                        <p>
                            Every delivery dispatched to {primaryClient.name} in{" "}
                            {currentMonthLabel}.
                        </p>
                    </div>
                    <span className="client-count">
                        {filteredCurrentDeliveries.length} Deliveries
                    </span>
                </div>

                <ModuleFilterBar
                    searchValue={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchPlaceholder="Search bill no, delivered by, or product..."
                    selects={[
                        {
                            id: "product",
                            label: "Product Type",
                            value: productFilter,
                            onChange: setProductFilter,
                            placeholder: "All Products",
                            options: ledgerProductOptions
                        }
                    ]}
                    dateRange={{
                        fromValue: dateFrom,
                        toValue: dateTo,
                        onFromChange: setDateFrom,
                        onToChange: setDateTo
                    }}
                    hasActiveFilters={hasActiveFilters}
                    onClear={clearFilters}
                    summaryText={`${filteredCurrentDeliveries.length} slips • ${filteredTotals.boxes} Boxes • ₹${filteredTotals.amount.toFixed(2)}`}
                />

                <div className="table-responsive">
                    <table className="client-table">
                        <thead>
                            <tr>
                                <th>Slip</th>
                                <th>Bill No</th>
                                <th>Date &amp; Time</th>
                                <th>Delivered By</th>
                                <th>Products &amp; Boxes</th>
                                <th>Total Boxes</th>
                                <th>Total Weight</th>
                                <th>Payment (₹)</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredCurrentDeliveries.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="client-empty">
                                        {currentSummary.groupedDeliveries.length === 0
                                            ? `No deliveries found for ${currentMonthLabel}.`
                                            : "No deliveries match your filter."}
                                    </td>
                                </tr>
                            ) : (
                                filteredCurrentDeliveries.map((group) => (
                                    <tr key={group.groupKey}>
                                        <td>
                                            <div className="slip-row-icons">
                                                <button
                                                    type="button"
                                                    className="icon-action-btn view-slip-btn"
                                                    title="View Delivery Slip"
                                                    aria-label={`View slip #${group.primary.id}`}
                                                    onClick={() =>
                                                        setSlipModalGroup(group)
                                                    }
                                                >
                                                    <Eye size={16} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon-action-btn print-slip-btn"
                                                    title="Download PDF Slip"
                                                    aria-label={`Download PDF slip #${group.primary.id}`}
                                                    onClick={() =>
                                                        downloadDeliverySlipPdf(
                                                            group
                                                        )
                                                    }
                                                >
                                                    <Printer size={16} />
                                                </button>
                                            </div>
                                        </td>
                                        <td>#{group.primary.id}</td>
                                        <td>{group.formattedDate}</td>
                                        <td>{group.primary.deliveredBy || "-"}</td>
                                        <td>
                                            {group.items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="ledger-item-line"
                                                >
                                                    <strong>
                                                        {item.metrics.productLabel}
                                                    </strong>{" "}
                                                    — {item.metrics.boxes} boxes @ ₹
                                                    {item.metrics.rate}
                                                </div>
                                            ))}
                                        </td>
                                        <td>
                                            <strong>{group.totalBoxes}</strong>
                                        </td>
                                        <td>
                                            {group.totalWeightKg.toFixed(2)} kg
                                        </td>
                                        <td>
                                            <strong className="type-amount">
                                                ₹{group.totalAmount.toFixed(2)}
                                            </strong>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* PAST MONTHS ARCHIVE LIST */}
            <section className="client-section-card">
                <div className="client-section-head">
                    <div className="archive-title-wrap">
                        <History size={20} />
                        <div>
                            <h3>Previous Months Archive List</h3>
                            <p>
                                When a month finishes, its total boxes, product
                                types, and payment summary are stored here
                                automatically while the new month resets from 0.
                            </p>
                        </div>
                    </div>
                    <span className="client-count">
                        {pastMonths.length} Archived{" "}
                        {pastMonths.length === 1 ? "Month" : "Months"}
                    </span>
                </div>

                <div className="table-responsive">
                    <table className="client-table">
                        <thead>
                            <tr>
                                <th>Month</th>
                                <th>Deliveries</th>
                                <th>Total Boxes</th>
                                <th>Total Weight</th>
                                <th>Product Types Summary</th>
                                <th>Total Payment (₹)</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {pastMonths.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="client-empty">
                                        No completed past months yet. At the end
                                        of {currentMonthLabel}, its summary will
                                        be saved here automatically.
                                    </td>
                                </tr>
                            ) : (
                                pastMonths.map((month) => (
                                    <tr key={month.monthKey}>
                                        <td>
                                            <strong>{month.monthLabel}</strong>
                                        </td>
                                        <td>{month.deliveryCount} Slips</td>
                                        <td>
                                            <strong>{month.totalBoxes}</strong>
                                        </td>
                                        <td>
                                            {month.totalWeightKg.toFixed(2)} kg
                                        </td>
                                        <td>
                                            {month.productBreakdown.map((p) => (
                                                <div
                                                    key={p.productKey}
                                                    className="ledger-item-line"
                                                >
                                                    {p.productName}:{" "}
                                                    <strong>
                                                        {p.boxes} boxes
                                                    </strong>{" "}
                                                    (₹{p.totalAmount.toFixed(2)})
                                                </div>
                                            ))}
                                        </td>
                                        <td>
                                            <strong className="type-amount">
                                                ₹{month.totalAmount.toFixed(2)}
                                            </strong>
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    type="button"
                                                    className="edit-btn"
                                                    onClick={() =>
                                                        setSelectedArchiveMonth(
                                                            month
                                                        )
                                                    }
                                                >
                                                    View
                                                </button>
                                                <button
                                                    type="button"
                                                    className="client-pdf-btn"
                                                    onClick={() =>
                                                        downloadClientMonthlyStatementPdf(
                                                            primaryClient,
                                                            month
                                                        )
                                                    }
                                                >
                                                    PDF
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* DELIVERY SLIP MODAL */}
            <SalesSlipModal
                group={slipModalGroup}
                onClose={() => setSlipModalGroup(null)}
            />

            {/* ARCHIVED MONTH DETAIL MODAL */}
            <ModalDialog
                open={Boolean(selectedArchiveMonth)}
                labelledBy="archive-month-title"
                className="form-modal-dialog"
                onClose={() => setSelectedArchiveMonth(null)}
            >
                {selectedArchiveMonth && (
                    <div className="slip-modal-shell">
                        <div className="slip-modal-topbar">
                            <span className="slip-modal-tag">
                                Archived Month — {selectedArchiveMonth.monthLabel}
                            </span>
                            <button
                                type="button"
                                className="slip-close-icon-btn"
                                aria-label="Close archived month modal"
                                onClick={() => setSelectedArchiveMonth(null)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="form-modal-body">
                            <h1 id="archive-month-title">
                                {primaryClient.name} —{" "}
                                {selectedArchiveMonth.monthLabel}
                            </h1>

                            <div className="client-type-cards-grid">
                                {selectedArchiveMonth.productBreakdown.map(
                                    (prod) => (
                                        <div
                                            key={prod.productKey}
                                            className="client-type-card"
                                        >
                                            <div className="client-type-card-top">
                                                <h4>{prod.productName}</h4>
                                                <span className="type-weight-badge">
                                                    {prod.totalWeightKg.toFixed(
                                                        2
                                                    )}{" "}
                                                    kg
                                                </span>
                                            </div>
                                            <div className="client-type-metrics">
                                                <div>
                                                    <span>Boxes Sold</span>
                                                    <strong>
                                                        {prod.boxes} Boxes
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span>Total Payment</span>
                                                    <strong className="type-amount">
                                                        ₹
                                                        {prod.totalAmount.toFixed(
                                                            2
                                                        )}
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                )}
                            </div>

                            <div
                                className="table-responsive"
                                style={{ marginTop: "18px" }}
                            >
                                <table className="client-table">
                                    <thead>
                                        <tr>
                                            <th>Slip</th>
                                            <th>Date</th>
                                            <th>Delivered By</th>
                                            <th>Products</th>
                                            <th>Boxes</th>
                                            <th>Total (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {selectedArchiveMonth.groupedDeliveries.map(
                                            (group) => (
                                                <tr key={group.groupKey}>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="icon-action-btn print-slip-btn"
                                                            title="Download PDF Slip"
                                                            onClick={() =>
                                                                downloadDeliverySlipPdf(
                                                                    group
                                                                )
                                                            }
                                                        >
                                                            <Printer size={15} />
                                                        </button>
                                                    </td>
                                                    <td>{group.formattedDate}</td>
                                                    <td>
                                                        {group.primary
                                                            .deliveredBy || "-"}
                                                    </td>
                                                    <td>
                                                        {group.items.map(
                                                            (item) => (
                                                                <div
                                                                    key={item.id}
                                                                >
                                                                    {
                                                                        item
                                                                            .metrics
                                                                            .productLabel
                                                                    }{" "}
                                                                    ({
                                                                        item
                                                                            .metrics
                                                                            .boxes
                                                                    }
                                                                    )
                                                                </div>
                                                            )
                                                        )}
                                                    </td>
                                                    <td>{group.totalBoxes}</td>
                                                    <td>
                                                        <strong>
                                                            ₹
                                                            {group.totalAmount.toFixed(
                                                                2
                                                            )}
                                                        </strong>
                                                    </td>
                                                </tr>
                                            )
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                className="client-cancel-btn"
                                onClick={() => setSelectedArchiveMonth(null)}
                            >
                                Close
                            </button>
                            <button
                                type="button"
                                className="client-submit-btn"
                                onClick={() =>
                                    downloadClientMonthlyStatementPdf(
                                        primaryClient,
                                        selectedArchiveMonth
                                    )
                                }
                            >
                                Download Statement PDF
                            </button>
                        </div>
                    </div>
                )}
            </ModalDialog>
        </div>
    );
};

export default ClientDetail;
