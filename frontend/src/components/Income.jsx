import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowUpRight,
    Calendar,
    IndianRupee,
    Plus,
    RefreshCw,
    TrendingUp,
    Users,
    Wallet,
    X
} from "lucide-react";
import "../css/Vehicle.css";
import "../css/Income.css";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";
import { authFetch } from "../utils/auth";
import {
    getClientIdentityKey,
    groupDeliveryEntries
} from "../utils/salesSlipPdf";
import { parseBoxWeightInKg } from "../utils/vehicleSlipPdf";
import {
    getPermanentGroupedVehicles,
    syncPermanentVehicleHistory
} from "../utils/vehicleStock";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText,
    toLocalDateString
} from "../utils/filters";

const INCOME_API_URL = "http://localhost:8081/api/income";
const DELIVERY_API_URL = "http://localhost:8081/api/delivery/showAll";
const VEHICLE_API_URL = "http://localhost:8081/api/vehicle/showAll";

const extractArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
};

const formatCurrency = (val) => `₹${(Number(val) || 0).toFixed(2)}`;

const getDeliveryClientName = (delivery) =>
    delivery?.client?.name || "Unknown Client";

const getDeliveryProductName = (delivery) =>
    delivery?.product?.name || `Product #${delivery?.product?.id || "-"}`;

const Income = () => {
    const navigate = useNavigate();

    const [incomes, setIncomes] = useState([]);
    const [deliveries, setDeliveries] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [formModalOpen, setFormModalOpen] = useState(false);
    const [selectedSalesGroupKey, setSelectedSalesGroupKey] = useState("");
    // Per-delivery-item cost inputs: { [deliveryId]: { value, mode: "per_kg" | "per_box", hint, weightKg } }
    const [itemCostInputs, setItemCostInputs] = useState({});

    // Filters (Global Search + Date Range only)
    const [searchQuery, setSearchQuery] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const [todayStr] = useState(() => toLocalDateString(new Date()));

    const fetchIncomes = async () => {
        const response = await authFetch(`${INCOME_API_URL}/showAll`);
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || "Failed to fetch income records");
        }
        setIncomes(extractArray(result));
    };

    const fetchDeliveries = async () => {
        const response = await authFetch(DELIVERY_API_URL);
        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.message || "Failed to fetch deliveries");
        }
        setDeliveries(extractArray(result));
    };

    const fetchVehicles = async () => {
        try {
            const response = await authFetch(VEHICLE_API_URL);
            const result = await response.json();
            if (response.ok) {
                const list = extractArray(result);
                setVehicles(list);
                syncPermanentVehicleHistory(list);
            }
        } catch (error) {
            console.error("Vehicle cost lookup fetch error:", error);
        }
    };

    const fetchAllData = async () => {
        try {
            setLoading(true);
            await Promise.all([
                fetchIncomes(),
                fetchDeliveries(),
                fetchVehicles()
            ]);
        } catch (error) {
            console.error("Income load error:", error);
            alert(error.message || "Failed to load income data");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        const initLoad = async () => {
            try {
                const [incRes, delRes, vehRes] = await Promise.all([
                    authFetch(`${INCOME_API_URL}/showAll`),
                    authFetch(DELIVERY_API_URL),
                    authFetch(VEHICLE_API_URL)
                ]);
                if (cancelled) return;

                if (incRes.ok) {
                    const incJson = await incRes.json();
                    setIncomes(extractArray(incJson));
                }
                if (delRes.ok) {
                    const delJson = await delRes.json();
                    setDeliveries(extractArray(delJson));
                }
                if (vehRes.ok) {
                    const vehJson = await vehRes.json();
                    const list = extractArray(vehJson);
                    setVehicles(list);
                    syncPermanentVehicleHistory(list);
                }
            } catch (error) {
                console.error("Income initial load error:", error);
            }
        };
        initLoad();
        return () => {
            cancelled = true;
        };
    }, []);

    // Map deliveryId -> existing income so settled deliveries are excluded
    const recordedDeliveryIds = useMemo(
        () =>
            new Set(
                incomes
                    .map((inc) => inc?.delivery?.id)
                    .filter((id) => id !== undefined && id !== null)
                    .map((id) => String(id))
            ),
        [incomes]
    );

    const groupedDeliveries = useMemo(
        () => groupDeliveryEntries(deliveries),
        [deliveries]
    );

    // Group unsettled deliveries together by customer sales slip (e.g. Rawa + Pista in one pick)
    const pendingSalesGroups = useMemo(() => {
        const list = [];
        for (const group of groupedDeliveries) {
            const pendingItems = (group.items || []).filter(
                (item) => !recordedDeliveryIds.has(String(item.id))
            );
            if (pendingItems.length === 0) continue;

            const totalPendingBoxes = pendingItems.reduce(
                (sum, item) => sum + (Number(item.boxes) || 0),
                0
            );
            const totalPendingRevenue = pendingItems.reduce(
                (sum, item) =>
                    sum + (Number(item.boxes) || 0) * (Number(item.rate) || 0),
                0
            );

            list.push({
                ...group,
                pendingItems,
                totalPendingBoxes,
                totalPendingRevenue
            });
        }
        return list.sort(
            (a, b) => Number(b.primary?.id || 0) - Number(a.primary?.id || 0)
        );
    }, [groupedDeliveries, recordedDeliveryIds]);

    const pendingDeliveryItemCount = useMemo(
        () =>
            pendingSalesGroups.reduce(
                (sum, g) => sum + g.pendingItems.length,
                0
            ),
        [pendingSalesGroups]
    );

    const selectedSalesGroup = useMemo(
        () =>
            pendingSalesGroups.find(
                (g) => g.groupKey === selectedSalesGroupKey
            ) || null,
        [pendingSalesGroups, selectedSalesGroupKey]
    );

    // Lookup latest vehicle purchase rate for a product
    const findSuggestedCostRateForDelivery = (delivery) => {
        if (!delivery?.product) return null;
        const targetProdId = delivery.product.id;
        const targetName = normalizeFilterText(delivery.product.name);

        const permanentItems = getPermanentGroupedVehicles().flatMap(
            (g) => g.items || []
        );
        const allVehicleItems = [...vehicles, ...permanentItems]
            .filter((v) => v && Number(v.rate) > 0)
            .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

        const match = allVehicleItems.find((v) => {
            if (
                targetProdId &&
                v.product?.id &&
                String(v.product.id) === String(targetProdId)
            ) {
                return true;
            }
            const vName = normalizeFilterText(v.type || v.product?.name);
            return Boolean(vName && targetName && vName === targetName);
        });

        return match
            ? { rate: Number(match.rate), driver: match.driverName }
            : null;
    };

    const handleSelectSalesGroup = (newGroupKey) => {
        setSelectedSalesGroupKey(newGroupKey);

        if (!newGroupKey) {
            setItemCostInputs({});
            return;
        }

        const pickedGroup = pendingSalesGroups.find(
            (g) => g.groupKey === newGroupKey
        );
        if (!pickedGroup) {
            setItemCostInputs({});
            return;
        }

        const nextInputs = {};
        for (const item of pickedGroup.pendingItems) {
            const weightKg = item?.product?.weightofbox
                ? parseBoxWeightInKg(item.product.weightofbox)
                : 0;
            const sellingRate = Number(item?.rate) || 0;
            const suggested = findSuggestedCostRateForDelivery(item);

            if (suggested) {
                const perKgBoxCost =
                    weightKg > 0 ? suggested.rate * weightKg : suggested.rate;
                const looksLikePerKg =
                    weightKg > 0 &&
                    (sellingRate <= 0 ||
                        Math.abs(perKgBoxCost - sellingRate) <
                            Math.abs(suggested.rate - sellingRate));

                const mode = looksLikePerKg ? "per_kg" : "per_box";
                const unitSuffix = looksLikePerKg ? "/kg" : "/box";
                nextInputs[item.id] = {
                    value: String(suggested.rate),
                    mode,
                    weightKg,
                    hint: suggested.driver
                        ? `Auto-filled from Vehicle (${suggested.driver}): ₹${suggested.rate.toFixed(
                              2
                          )}${unitSuffix}`
                        : `Auto-filled from Vehicle: ₹${suggested.rate.toFixed(
                              2
                          )}${unitSuffix}`
                };
            } else {
                nextInputs[item.id] = {
                    value: "",
                    mode: weightKg > 0 ? "per_kg" : "per_box",
                    weightKg,
                    hint: ""
                };
            }
        }
        setItemCostInputs(nextInputs);
    };

    const handleItemCostValueChange = (deliveryId, nextVal) => {
        setItemCostInputs((prev) => ({
            ...prev,
            [deliveryId]: {
                ...(prev[deliveryId] || { mode: "per_box", weightKg: 0, hint: "" }),
                value: nextVal
            }
        }));
    };

    const handleItemUnitModeChange = (deliveryId, nextMode) => {
        setItemCostInputs((prev) => {
            const current = prev[deliveryId];
            if (!current || current.mode === nextMode) return prev;

            const weightKg = current.weightKg || 0;
            const num = Number(current.value);
            let nextValue = current.value;

            if (
                current.value !== "" &&
                !Number.isNaN(num) &&
                num >= 0 &&
                weightKg > 0
            ) {
                const converted =
                    nextMode === "per_box" ? num * weightKg : num / weightKg;
                nextValue = String(Number(converted.toFixed(2)));
            }

            return {
                ...prev,
                [deliveryId]: {
                    ...current,
                    mode: nextMode,
                    value: nextValue
                }
            };
        });
    };

    // Live profit calculation for each product item + combined group totals
    const liveGroupPreview = useMemo(() => {
        if (!selectedSalesGroup) return null;

        const items = selectedSalesGroup.pendingItems.map((item) => {
            const inputState = itemCostInputs[item.id] || {
                value: "",
                mode: "per_box",
                weightKg: 0,
                hint: ""
            };
            const boxes = Number(item.boxes) || 0;
            const sellingRate = Number(item.rate) || 0;
            const revenue = boxes * sellingRate;

            const hasValidCost =
                inputState.value !== "" &&
                !Number.isNaN(Number(inputState.value)) &&
                Number(inputState.value) >= 0;

            const enteredNum = hasValidCost ? Number(inputState.value) : null;
            const costPerBox =
                enteredNum !== null
                    ? inputState.mode === "per_kg" && inputState.weightKg > 0
                        ? enteredNum * inputState.weightKg
                        : enteredNum
                    : null;
            const cost = costPerBox !== null ? boxes * costPerBox : null;
            const profit = cost !== null ? revenue - cost : null;
            const profitPerBox =
                costPerBox !== null ? sellingRate - costPerBox : null;

            return {
                item,
                inputState,
                boxes,
                sellingRate,
                revenue,
                costPerBox,
                cost,
                profit,
                profitPerBox
            };
        });

        const totalBoxes = items.reduce((sum, r) => sum + r.boxes, 0);
        const totalRevenue = items.reduce((sum, r) => sum + r.revenue, 0);
        const allItemsHaveValidCost = items.every((r) => r.cost !== null);
        const totalCost = allItemsHaveValidCost
            ? items.reduce((sum, r) => sum + r.cost, 0)
            : null;
        const totalProfit =
            totalCost !== null ? totalRevenue - totalCost : null;
        const marginPct =
            totalProfit !== null && totalRevenue > 0
                ? (totalProfit / totalRevenue) * 100
                : 0;

        return {
            items,
            totalBoxes,
            totalRevenue,
            totalCost,
            totalProfit,
            marginPct,
            allItemsHaveValidCost
        };
    }, [selectedSalesGroup, itemCostInputs]);

    const handleOpenFormModal = async () => {
        setSelectedSalesGroupKey("");
        setItemCostInputs({});
        setFormModalOpen(true);
        try {
            await Promise.all([fetchDeliveries(), fetchVehicles()]);
        } catch (err) {
            console.error("Refresh before modal error:", err);
        }
    };

    const handleCloseFormModal = () => {
        setFormModalOpen(false);
        setSelectedSalesGroupKey("");
        setItemCostInputs({});
    };

    const handleCreateIncome = async (e) => {
        e.preventDefault();

        if (!selectedSalesGroup || !liveGroupPreview) {
            alert("Please select a sales delivery first.");
            return;
        }

        if (!liveGroupPreview.allItemsHaveValidCost) {
            alert("Please enter a valid Cost Price for every product in this sale.");
            return;
        }

        setSaving(true);
        try {
            for (const row of liveGroupPreview.items) {
                const costPricePerBox = Number(row.costPerBox.toFixed(2));
                const response = await authFetch(`${INCOME_API_URL}/create`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        deliveryId: Number(row.item.id),
                        costPricePerBox
                    })
                });

                const result = await response.json();
                if (!response.ok) {
                    throw new Error(
                        result.message ||
                            `Failed to save income for ${getDeliveryProductName(
                                row.item
                            )}`
                    );
                }
            }

            const clientName = getDeliveryClientName(selectedSalesGroup.primary);
            alert(
                `Profit Saved (${liveGroupPreview.items.length} ${
                    liveGroupPreview.items.length === 1 ? "product" : "products"
                })! Client "${clientName}" profit: ${formatCurrency(
                    liveGroupPreview.totalProfit
                )}`
            );

            handleCloseFormModal();
            await fetchAllData();
        } catch (error) {
            console.error("Create Income Error:", error);
            alert(error.message || "Error saving income");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteIncome = async (income) => {
        const clientName = getDeliveryClientName(income?.delivery);
        if (
            !window.confirm(
                `Delete income record #${income.id} for "${clientName}" (Profit: ₹${Number(
                    income.profit || 0
                ).toFixed(2)})?`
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

    // Today's metrics & client-wise profit cards
    const todaySummary = useMemo(() => {
        const todayIncomes = incomes.filter(
            (inc) =>
                toLocalDateString(inc.createdAt || inc.delivery?.createdAt) ===
                todayStr
        );

        const clientMap = new Map();
        let totalRevenue = 0;
        let totalCost = 0;
        let totalProfit = 0;
        let totalBoxes = 0;

        for (const inc of todayIncomes) {
            const client = inc?.delivery?.client || {};
            const key =
                getClientIdentityKey(client) ||
                `client-${client.id || inc.id}`;
            const rev = Number(inc.totalRevenue) || 0;
            const cost = Number(inc.totalCost) || 0;
            const profit = Number(inc.profit) || 0;
            const boxes = Number(inc.boxes) || 0;

            totalRevenue += rev;
            totalCost += cost;
            totalProfit += profit;
            totalBoxes += boxes;

            if (!clientMap.has(key)) {
                clientMap.set(key, {
                    key,
                    name: client.name || "Unknown Client",
                    number: client.number || "-",
                    boxes: 0,
                    revenue: 0,
                    cost: 0,
                    profit: 0,
                    count: 0,
                    products: new Set()
                });
            }

            const bucket = clientMap.get(key);
            bucket.boxes += boxes;
            bucket.revenue += rev;
            bucket.cost += cost;
            bucket.profit += profit;
            bucket.count += 1;
            if (inc?.delivery?.product?.name) {
                bucket.products.add(inc.delivery.product.name);
            }
        }

        const clientCards = Array.from(clientMap.values())
            .map((entry) => ({
                ...entry,
                productList: Array.from(entry.products)
            }))
            .sort((a, b) => b.profit - a.profit);

        return {
            count: todayIncomes.length,
            totalBoxes,
            totalRevenue,
            totalCost,
            totalProfit,
            clientCards
        };
    }, [incomes, todayStr]);

    const overallTotalProfit = useMemo(
        () =>
            incomes.reduce(
                (sum, inc) => sum + (Number(inc.profit) || 0),
                0
            ),
        [incomes]
    );

    const filteredIncomes = useMemo(
        () =>
            incomes.filter((inc) => {
                const delivery = inc.delivery || {};
                const client = delivery.client || {};
                const productName = getDeliveryProductName(delivery);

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
                    client.name,
                    client.number,
                    productName,
                    delivery.deliveredBy
                ]);
            }),
        [incomes, dateFrom, dateTo, searchQuery]
    );

    const filteredTotals = useMemo(
        () =>
            filteredIncomes.reduce(
                (acc, inc) => ({
                    boxes: acc.boxes + (Number(inc.boxes) || 0),
                    revenue: acc.revenue + (Number(inc.totalRevenue) || 0),
                    cost: acc.cost + (Number(inc.totalCost) || 0),
                    profit: acc.profit + (Number(inc.profit) || 0)
                }),
                { boxes: 0, revenue: 0, cost: 0, profit: 0 }
            ),
        [filteredIncomes]
    );

    const isTodayFilterActive = dateFrom === todayStr && dateTo === todayStr;

    const handleToggleTodayFilter = () => {
        if (isTodayFilterActive) {
            setDateFrom("");
            setDateTo("");
        } else {
            setDateFrom(todayStr);
            setDateTo(todayStr);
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

    return (
        <div className="income-container">
            {/* HEADER */}
            <div className="income-header">
                <div>
                    <h2>Income &amp; Profit Management</h2>
                    <p>
                        Select a customer&apos;s sales order to view instant
                        combined profit across all products and save earnings.
                    </p>
                </div>

                <div className="module-header-actions">
                    <span className="income-count">
                        Saved Entries: {incomes.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-income"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        Add Income / Profit
                    </button>
                </div>
            </div>

            {/* TOP KPI SUMMARY CARDS */}
            <section className="income-kpi-grid" aria-label="Income summary">
                <div className="income-kpi-card income-kpi-profit">
                    <div className="income-kpi-icon">
                        <TrendingUp size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Today&apos;s Net Profit
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(todaySummary.totalProfit)}
                        </strong>
                        <small className="income-kpi-sub">
                            {todaySummary.clientCards.length}{" "}
                            {todaySummary.clientCards.length === 1
                                ? "Client"
                                : "Clients"}{" "}
                            • {todaySummary.totalBoxes} Boxes today
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-revenue">
                    <div className="income-kpi-icon">
                        <IndianRupee size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Today&apos;s Revenue
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(todaySummary.totalRevenue)}
                        </strong>
                        <small className="income-kpi-sub">
                            From {todaySummary.count} settled{" "}
                            {todaySummary.count === 1 ? "sale" : "sales"}
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-cost">
                    <div className="income-kpi-icon">
                        <Wallet size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Today&apos;s Total Cost
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(todaySummary.totalCost)}
                        </strong>
                        <small className="income-kpi-sub">
                            Cost across {todaySummary.totalBoxes} boxes
                        </small>
                    </div>
                </div>

                <div className="income-kpi-card income-kpi-overall">
                    <div className="income-kpi-icon">
                        <Users size={21} />
                    </div>
                    <div>
                        <span className="income-kpi-label">
                            Total Recorded Profit
                        </span>
                        <strong className="income-kpi-value">
                            {formatCurrency(overallTotalProfit)}
                        </strong>
                        <small className="income-kpi-sub">
                            {pendingDeliveryItemCount} pending items left
                        </small>
                    </div>
                </div>
            </section>

            {/* TODAY'S CLIENT-WISE PROFIT SUMMARY */}
            <section
                className="income-client-profit-card"
                aria-label="Today's client-wise profit"
            >
                <div className="income-section-head">
                    <div>
                        <div className="income-section-title">
                            <Users size={19} />
                            <h3>Today&apos;s Client-Wise Profit</h3>
                        </div>
                        <p className="income-section-sub">
                            Exact profit earned from each client today ({todayStr}).
                            Click &quot;Data&quot; on any card to open full client details.
                        </p>
                    </div>

                    <div className="module-header-actions">
                        <span className="income-today-badge">
                            Today Total: {formatCurrency(todaySummary.totalProfit)}
                        </span>
                        <button
                            type="button"
                            className={`income-quick-today-btn ${
                                isTodayFilterActive ? "active" : ""
                            }`}
                            onClick={handleToggleTodayFilter}
                        >
                            <Calendar size={14} />
                            {isTodayFilterActive ? "Showing Today" : "Filter Today"}
                        </button>
                    </div>
                </div>

                {todaySummary.clientCards.length === 0 ? (
                    <div className="income-empty-box">
                        No client profit saved for today yet. Click &quot;Add Income /
                        Profit&quot;, select a sales order, and save to track
                        today&apos;s client-wise profit.
                    </div>
                ) : (
                    <div className="income-client-cards-grid">
                        {todaySummary.clientCards.map((card) => (
                            <article
                                key={card.key}
                                className="income-client-card"
                            >
                                <div className="income-client-card-top">
                                    <div>
                                        <h4 className="income-client-name">
                                            {card.name}
                                        </h4>
                                        <span className="income-client-meta">
                                            {card.number} • {card.count}{" "}
                                            {card.count === 1
                                                ? "entry"
                                                : "entries"}{" "}
                                            ({card.productList.join(", ") || "Goods"})
                                        </span>
                                    </div>

                                    <span
                                        className={`income-client-profit-pill ${
                                            card.profit >= 0
                                                ? "profit-positive"
                                                : "profit-negative"
                                        }`}
                                    >
                                        {card.profit >= 0 ? "+" : ""}
                                        {formatCurrency(card.profit)}
                                    </span>
                                </div>

                                <div className="income-client-card-stats">
                                    <div>
                                        <span>Boxes Sold</span>
                                        <strong>{card.boxes}</strong>
                                    </div>
                                    <div>
                                        <span>Revenue</span>
                                        <strong>
                                            {formatCurrency(card.revenue)}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Total Cost</span>
                                        <strong>{formatCurrency(card.cost)}</strong>
                                    </div>
                                </div>

                                <div className="income-client-card-footer">
                                    <button
                                        type="button"
                                        className="income-data-btn"
                                        onClick={() =>
                                            navigate(
                                                `/admin/income/client/${encodeURIComponent(
                                                    card.key
                                                )}`
                                            )
                                        }
                                    >
                                        Data
                                        <ArrowUpRight size={14} />
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {/* FILTER BAR */}
            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Global search (client, phone, product, delivery #, or ID)..."
                dateRange={{
                    fromValue: dateFrom,
                    toValue: dateTo,
                    onFromChange: setDateFrom,
                    onToChange: setDateTo
                }}
                hasActiveFilters={hasActiveFilters}
                onClear={clearFilters}
                summaryText={`${filteredIncomes.length}/${incomes.length} Entries • Profit: ${formatCurrency(
                    filteredTotals.profit
                )}`}
            />

            {/* SAVED INCOME RECORDS TABLE */}
            <div className="vehicle-table-card">
                <div className="table-heading">
                    <h3>Saved Income &amp; Profit Records</h3>

                    <button
                        type="button"
                        className="refresh-btn"
                        onClick={fetchAllData}
                    >
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>

                <div className="table-responsive">
                    <table className="vehicle-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Delivery #</th>
                                <th>Client Name</th>
                                <th>Product</th>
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
                            {loading ? (
                                <tr>
                                    <td colSpan="12">Loading...</td>
                                </tr>
                            ) : filteredIncomes.length === 0 ? (
                                <tr>
                                    <td colSpan="12">
                                        {incomes.length === 0
                                            ? "No Income Records Found — Click Add Income / Profit to calculate profit."
                                            : "No income records match your filter."}
                                    </td>
                                </tr>
                            ) : (
                                filteredIncomes.map((inc) => {
                                    const delivery = inc.delivery || {};
                                    const client = delivery.client || {};
                                    const profitVal = Number(inc.profit) || 0;

                                    return (
                                        <tr key={inc.id}>
                                            <td>{inc.id}</td>
                                            <td>#{delivery.id || "-"}</td>
                                            <td>
                                                <strong>
                                                    {client.name || "-"}
                                                </strong>
                                                {client.number ? (
                                                    <div className="product-weight-sub">
                                                        {client.number}
                                                    </div>
                                                ) : null}
                                            </td>
                                            <td>
                                                {getDeliveryProductName(
                                                    delivery
                                                )}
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

                {filteredIncomes.length > 0 && (
                    <div className="income-table-footer">
                        <span>
                            Total Boxes:{" "}
                            <strong>{filteredTotals.boxes}</strong>
                        </span>
                        <span>
                            Total Revenue:{" "}
                            <strong>
                                {formatCurrency(filteredTotals.revenue)}
                            </strong>
                        </span>
                        <span>
                            Total Cost:{" "}
                            <strong>{formatCurrency(filteredTotals.cost)}</strong>
                        </span>
                        <span>
                            Net Profit:{" "}
                            <strong
                                style={{
                                    color:
                                        filteredTotals.profit >= 0
                                            ? "#15803d"
                                            : "#b91c1c"
                                }}
                            >
                                {formatCurrency(filteredTotals.profit)}
                            </strong>
                        </span>
                    </div>
                )}
            </div>

            {/* ADD INCOME / PROFIT CALCULATOR MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="income-form-title"
                className="form-modal-dialog"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            Income &amp; Profit Calculator
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close income form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleCreateIncome}>
                        <div className="form-modal-body">
                            <h1 id="income-form-title">
                                Calculate &amp; Save Sales Profit
                            </h1>
                            <p className="income-modal-subtitle">
                                Select a customer sales order — if multiple
                                products (e.g. Rawa &amp; Pista) were sold
                                together, all appear together and save at once.
                            </p>

                            <div className="form-group" style={{ marginBottom: "16px" }}>
                                <label htmlFor="income-delivery-select">
                                    Select Sales Order (Client) *
                                </label>
                                <select
                                    id="income-delivery-select"
                                    value={selectedSalesGroupKey}
                                    onChange={(e) =>
                                        handleSelectSalesGroup(e.target.value)
                                    }
                                    autoFocus
                                    required
                                >
                                    <option value="">
                                        {pendingSalesGroups.length === 0
                                            ? "-- All Sales Orders Already Settled --"
                                            : "-- Select Client Sales Order --"}
                                    </option>
                                    {pendingSalesGroups.map((group) => {
                                        const cName = getDeliveryClientName(
                                            group.primary
                                        );
                                        const prodSummary = group.pendingItems
                                            .map((it) =>
                                                getDeliveryProductName(it)
                                            )
                                            .join(" + ");
                                        const dt = group.primary?.createdAt
                                            ? new Date(
                                                  group.primary.createdAt
                                              ).toLocaleDateString("en-IN")
                                            : "";
                                        return (
                                            <option
                                                key={group.groupKey}
                                                value={group.groupKey}
                                            >
                                                #{group.primary?.id} — {cName} |{" "}
                                                {prodSummary} (
                                                {group.totalPendingBoxes} boxes = ₹
                                                {group.totalPendingRevenue.toFixed(
                                                    0
                                                )}
                                                ){dt ? ` — ${dt}` : ""}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            {selectedSalesGroup && (
                                <div className="income-sales-snapshot">
                                    <div className="income-snapshot-head">
                                        <h4>
                                            Selected Order —{" "}
                                            {getDeliveryClientName(
                                                selectedSalesGroup.primary
                                            )}
                                        </h4>
                                        <span className="income-snapshot-date">
                                            {selectedSalesGroup.formattedDate}
                                        </span>
                                    </div>

                                    <div className="income-snapshot-grid">
                                        <div>
                                            <span>Client</span>
                                            <strong>
                                                {getDeliveryClientName(
                                                    selectedSalesGroup.primary
                                                )}
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Delivered By</span>
                                            <strong>
                                                {selectedSalesGroup.primary
                                                    ?.deliveredBy || "-"}
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Products</span>
                                            <strong>
                                                {
                                                    selectedSalesGroup
                                                        .pendingItems.length
                                                }{" "}
                                                {selectedSalesGroup.pendingItems
                                                    .length === 1
                                                    ? "Product"
                                                    : "Products"}
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Total Boxes</span>
                                            <strong>
                                                {
                                                    selectedSalesGroup.totalPendingBoxes
                                                }{" "}
                                                Boxes
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* PER-PRODUCT COST & PROFIT ROWS */}
                            {liveGroupPreview && (
                                <div className="income-items-breakdown">
                                    {liveGroupPreview.items.map((row) => {
                                        const d = row.item;
                                        const { inputState } = row;
                                        const weightKg = inputState.weightKg;

                                        return (
                                            <div
                                                key={d.id}
                                                className="income-item-cost-card"
                                            >
                                                <div className="income-item-cost-top">
                                                    <div>
                                                        <h5>
                                                            {getDeliveryProductName(
                                                                d
                                                            )}
                                                            {d.product
                                                                ?.weightofbox
                                                                ? ` (${d.product.weightofbox})`
                                                                : ""}
                                                        </h5>
                                                        <div className="income-item-sub">
                                                            Bill #{d.id} •{" "}
                                                            {row.boxes} Boxes ×{" "}
                                                            {formatCurrency(
                                                                row.sellingRate
                                                            )}
                                                            /box
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`income-client-profit-pill ${
                                                            row.profit === null
                                                                ? ""
                                                                : row.profit >=
                                                                  0
                                                                ? "profit-positive"
                                                                : "profit-negative"
                                                        }`}
                                                    >
                                                        {row.profit !== null
                                                            ? `Profit: ${
                                                                  row.profit >=
                                                                  0
                                                                      ? "+"
                                                                      : ""
                                                              }${formatCurrency(
                                                                  row.profit
                                                              )}`
                                                            : "Enter Cost"}
                                                    </span>
                                                </div>

                                                <div className="income-item-cost-grid">
                                                    <div className="form-group">
                                                        <div className="income-cost-label-row">
                                                            <label
                                                                htmlFor={`income-cost-${d.id}`}
                                                            >
                                                                {inputState.mode ===
                                                                    "per_kg" &&
                                                                weightKg > 0
                                                                    ? "Cost / KG (₹) *"
                                                                    : "Cost / Box (₹) *"}
                                                            </label>

                                                            {weightKg > 0 && (
                                                                <div
                                                                    className="income-unit-toggle"
                                                                    role="group"
                                                                    aria-label="Cost unit"
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            inputState.mode ===
                                                                            "per_kg"
                                                                                ? "active"
                                                                                : ""
                                                                        }
                                                                        onClick={() =>
                                                                            handleItemUnitModeChange(
                                                                                d.id,
                                                                                "per_kg"
                                                                            )
                                                                        }
                                                                    >
                                                                        Per KG
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className={
                                                                            inputState.mode ===
                                                                            "per_box"
                                                                                ? "active"
                                                                                : ""
                                                                        }
                                                                        onClick={() =>
                                                                            handleItemUnitModeChange(
                                                                                d.id,
                                                                                "per_box"
                                                                            )
                                                                        }
                                                                    >
                                                                        Per Box
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <input
                                                            id={`income-cost-${d.id}`}
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            placeholder={
                                                                inputState.mode ===
                                                                    "per_kg" &&
                                                                weightKg > 0
                                                                    ? "Rate / kg"
                                                                    : "Cost / box"
                                                            }
                                                            value={
                                                                inputState.value
                                                            }
                                                            onChange={(e) =>
                                                                handleItemCostValueChange(
                                                                    d.id,
                                                                    e.target
                                                                        .value
                                                                )
                                                            }
                                                            required
                                                        />

                                                        {row.costPerBox !==
                                                            null && (
                                                            <span className="income-cost-hint">
                                                                {inputState.mode ===
                                                                    "per_kg" &&
                                                                weightKg > 0
                                                                    ? `₹${Number(
                                                                          inputState.value
                                                                      ).toFixed(
                                                                          2
                                                                      )}/kg × ${weightKg}kg = ₹${row.costPerBox.toFixed(
                                                                          2
                                                                      )}/box`
                                                                    : `₹${row.costPerBox.toFixed(
                                                                          2
                                                                      )}/box`}
                                                                {inputState.hint
                                                                    ? ` (${inputState.hint})`
                                                                    : ""}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="income-item-stat-box">
                                                        <span>Selling</span>
                                                        <strong>
                                                            {formatCurrency(
                                                                row.revenue
                                                            )}
                                                        </strong>
                                                    </div>

                                                    <div className="income-item-stat-box">
                                                        <span>Total Cost</span>
                                                        <strong>
                                                            {row.cost !== null
                                                                ? formatCurrency(
                                                                      row.cost
                                                                  )
                                                                : "--"}
                                                        </strong>
                                                    </div>

                                                    <div className="income-item-stat-box">
                                                        <span>Profit/Box</span>
                                                        <strong>
                                                            {row.profitPerBox !==
                                                            null
                                                                ? formatCurrency(
                                                                      row.profitPerBox
                                                                  )
                                                                : "--"}
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* COMBINED LIVE PROFIT PREVIEW */}
                            {liveGroupPreview && (
                                <div
                                    className={`income-live-profit-box ${
                                        liveGroupPreview.totalProfit !== null &&
                                        liveGroupPreview.totalProfit < 0
                                            ? "loss-mode"
                                            : ""
                                    }`}
                                >
                                    <div className="income-live-profit-head">
                                        <h4>
                                            <TrendingUp size={17} />
                                            Combined Order Profit Preview
                                        </h4>
                                        {liveGroupPreview.totalProfit !==
                                            null && (
                                            <span className="income-margin-pill">
                                                Margin:{" "}
                                                {liveGroupPreview.marginPct.toFixed(
                                                    1
                                                )}
                                                %
                                            </span>
                                        )}
                                    </div>

                                    <div className="income-live-metrics">
                                        <div className="income-metric-tile">
                                            <span>Total Selling Revenue</span>
                                            <strong>
                                                {formatCurrency(
                                                    liveGroupPreview.totalRevenue
                                                )}
                                            </strong>
                                        </div>

                                        <div className="income-metric-tile">
                                            <span>Total Cost</span>
                                            <strong>
                                                {liveGroupPreview.totalCost !==
                                                null
                                                    ? formatCurrency(
                                                          liveGroupPreview.totalCost
                                                      )
                                                    : "Enter Cost Prices"}
                                            </strong>
                                        </div>

                                        <div className="income-metric-tile highlight">
                                            <span>
                                                {liveGroupPreview.totalProfit !==
                                                    null &&
                                                liveGroupPreview.totalProfit < 0
                                                    ? "Net Loss"
                                                    : "Net Profit"}
                                            </span>
                                            <strong>
                                                {liveGroupPreview.totalProfit !==
                                                null
                                                    ? `${
                                                          liveGroupPreview.totalProfit >=
                                                          0
                                                              ? "+"
                                                              : ""
                                                      }${formatCurrency(
                                                          liveGroupPreview.totalProfit
                                                      )}`
                                                    : "--"}
                                            </strong>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                className="cancel-btn"
                                onClick={handleCloseFormModal}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="income-save-btn"
                                disabled={
                                    saving ||
                                    !selectedSalesGroup ||
                                    !liveGroupPreview?.allItemsHaveValidCost
                                }
                            >
                                {saving ? "Saving..." : "Save Profit"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>
        </div>
    );
};

export default Income;
