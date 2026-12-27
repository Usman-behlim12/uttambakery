import React, { useEffect, useMemo, useState } from "react";
import { PackageCheck, Plus, RefreshCw, Truck, X } from "lucide-react";
import "../css/Vehicle.css";
import "../css/Chembur.css";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";
import { authFetch } from "../utils/auth";
import { useAuth } from "../context/AuthContext";
import { groupVehicleEntries } from "../utils/vehicleSlipPdf";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText
} from "../utils/filters";
import {
    deductVehicleStock,
    formatVehicleDropdownLabel,
    getVehicleStockSummaryList,
    syncPermanentVehicleHistory,
    validateVehicleStockForDeduction
} from "../utils/vehicleStock";

const CHEMBUR_API_URL = "http://localhost:8081/api/chembur";
const CHEMBUR_DELIVERY_API_URL = "http://localhost:8081/api/chembur-delivery";
const PRODUCT_API_URL = "http://localhost:8081/api/products/showAll";
const VEHICLE_API_URL = "http://localhost:8081/api/vehicle/showAll";

const emptyChemburForm = () => ({
    type: "",
    box: ""
});

const emptyDeliveryForm = () => ({
    type: "",
    boxstock: "",
    rate: ""
});

const normalizeType = (typeStr) => (typeStr || "").trim().toLowerCase();

const Chembur = () => {
    const { isChemburOnly } = useAuth();
    const [entries, setEntries] = useState([]);
    const [deliveries, setDeliveries] = useState([]);
    const [products, setProducts] = useState([]);
    const [vehicles, setVehicles] = useState([]);

    const [chemburForm, setChemburForm] = useState(emptyChemburForm);
    const [editChemburId, setEditChemburId] = useState(null);
    const [editingOriginalEntry, setEditingOriginalEntry] = useState(null);
    const [chemburModalOpen, setChemburModalOpen] = useState(false);

    const [deliveryForm, setDeliveryForm] = useState(emptyDeliveryForm);
    const [selectedVehicleKey, setSelectedVehicleKey] = useState("");
    const [editDeliveryId, setEditDeliveryId] = useState(null);
    const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);

    const [loading, setLoading] = useState(false);
    const [savingChembur, setSavingChembur] = useState(false);
    const [savingDelivery, setSavingDelivery] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [productFilter, setProductFilter] = useState("");
    const [stockStatusFilter, setStockStatusFilter] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const fetchEntries = async () => {
        const response = await authFetch(`${CHEMBUR_API_URL}/showAll`);
        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Failed to fetch Chembur entries"
            );
        }

        setEntries(result.data || []);
    };

    const fetchDeliveries = async () => {
        const response = await authFetch(`${CHEMBUR_DELIVERY_API_URL}/showAll`);
        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Failed to fetch Chembur delivery entries"
            );
        }

        setDeliveries(result.data || []);
    };

    const fetchProducts = async () => {
        try {
            const response = await authFetch(PRODUCT_API_URL);
            const result = await response.json();
            if (response.ok) {
                setProducts(result.data || []);
            }
        } catch (error) {
            console.error("Fetch Products Error:", error);
        }
    };

    const fetchVehicles = async () => {
        try {
            const response = await authFetch(VEHICLE_API_URL);
            const result = await response.json();
            if (response.ok) {
                const list = result.data || [];
                setVehicles(list);
                syncPermanentVehicleHistory(list);
            }
        } catch (error) {
            console.error("Fetch Vehicles Error:", error);
        }
    };

    const fetchAllData = async () => {
        try {
            setLoading(true);
            await Promise.all([fetchEntries(), fetchDeliveries(), fetchVehicles()]);
        } catch (error) {
            console.error("Fetch Chembur Data Error:", error);
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAllData();
        fetchProducts();
    }, []);

    const groupedVehicles = useMemo(
        () => groupVehicleEntries(vehicles),
        [vehicles]
    );

    const selectedVehicleGroup = useMemo(
        () =>
            groupedVehicles.find((g) => g.groupKey === selectedVehicleKey) ||
            null,
        [groupedVehicles, selectedVehicleKey]
    );

    const selectedVehicleStockList = useMemo(
        () => getVehicleStockSummaryList(selectedVehicleGroup),
        [selectedVehicleGroup]
    );

    // Map product type (lowercase) -> total available delivery boxstock
    const stockByType = useMemo(() => {
        const map = new Map();
        for (const d of deliveries) {
            const key = normalizeType(d.type);
            if (!key) continue;
            map.set(key, (map.get(key) || 0) + (Number(d.boxstock) || 0));
        }
        return map;
    }, [deliveries]);

    const totalDeliveryStock = useMemo(
        () =>
            deliveries.reduce(
                (sum, item) => sum + (Number(item.boxstock) || 0),
                0
            ),
        [deliveries]
    );

    const productFilterOptions = useMemo(() => {
        const seen = new Map();
        for (const p of products) {
            const name = (p?.name || "").trim();
            if (!name) continue;
            const key = normalizeFilterText(name);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: name });
            }
        }
        for (const item of [...deliveries, ...entries]) {
            const name = (item?.type || "").trim();
            if (!name) continue;
            const key = normalizeFilterText(name);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: name });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [products, deliveries, entries]);

    const filteredDeliveries = useMemo(
        () =>
            deliveries.filter((item) => {
                if (
                    productFilter &&
                    normalizeFilterText(item.type) !== productFilter
                ) {
                    return false;
                }
                const boxStock = Number(item.boxstock) || 0;
                if (stockStatusFilter === "in_stock" && boxStock <= 0) {
                    return false;
                }
                if (stockStatusFilter === "out_of_stock" && boxStock > 0) {
                    return false;
                }
                if (
                    !matchesDateRange(
                        item.date || item.createdAt,
                        dateFrom,
                        dateTo
                    )
                ) {
                    return false;
                }
                return matchesSearchQuery(searchQuery, [
                    item.id,
                    item.type,
                    item.rate,
                    item.boxstock
                ]);
            }),
        [deliveries, productFilter, stockStatusFilter, dateFrom, dateTo, searchQuery]
    );

    const filteredEntries = useMemo(
        () =>
            entries.filter((entry) => {
                if (
                    productFilter &&
                    normalizeFilterText(entry.type) !== productFilter
                ) {
                    return false;
                }
                if (
                    !matchesDateRange(
                        entry.date || entry.createdAt,
                        dateFrom,
                        dateTo
                    )
                ) {
                    return false;
                }
                return matchesSearchQuery(searchQuery, [
                    entry.id,
                    entry.type,
                    entry.box
                ]);
            }),
        [entries, productFilter, dateFrom, dateTo, searchQuery]
    );

    const filteredDeliveryStock = useMemo(
        () =>
            filteredDeliveries.reduce(
                (sum, item) => sum + (Number(item.boxstock) || 0),
                0
            ),
        [filteredDeliveries]
    );

    const filteredDeliveryAmount = useMemo(
        () =>
            filteredDeliveries.reduce(
                (sum, item) =>
                    sum +
                    (Number(item.boxstock) || 0) * (Number(item.rate) || 0),
                0
            ),
        [filteredDeliveries]
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() ||
            productFilter ||
            stockStatusFilter ||
            dateFrom ||
            dateTo
    );
    const clearFilters = () => {
        setSearchQuery("");
        setProductFilter("");
        setStockStatusFilter("");
        setDateFrom("");
        setDateTo("");
    };

    const getAvailableStockForType = (typeStr) =>
        stockByType.get(normalizeType(typeStr)) || 0;

    // Update a single ChemburDelivery record via PUT
    const updateDeliveryStockRecord = async (deliveryRecord, nextBoxstock) => {
        const response = await authFetch(
            `${CHEMBUR_DELIVERY_API_URL}/update/${deliveryRecord.id}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    type: deliveryRecord.type,
                    rate: Number(deliveryRecord.rate),
                    boxstock: Math.max(0, Math.round(nextBoxstock))
                })
            }
        );
        const result = await response.json();
        if (!response.ok) {
            throw new Error(
                result.message || "Failed to update Chembur delivery stock"
            );
        }
    };

    // Deduct boxes FIFO across matching ChemburDelivery entries for a type
    const deductDeliveryStock = async (
        typeStr,
        qtyToDeduct,
        currentDeliveries
    ) => {
        let remaining = qtyToDeduct;
        const targetKey = normalizeType(typeStr);
        const matching = currentDeliveries
            .filter(
                (d) =>
                    normalizeType(d.type) === targetKey &&
                    (Number(d.boxstock) || 0) > 0
            )
            .sort((a, b) => Number(a.id) - Number(b.id));

        for (const rec of matching) {
            if (remaining <= 0) break;
            const current = Number(rec.boxstock) || 0;
            const take = Math.min(current, remaining);
            await updateDeliveryStockRecord(rec, current - take);
            remaining -= take;
        }
    };

    // Restore boxes back to a matching ChemburDelivery entry (on edit reduction / delete)
    const restoreDeliveryStock = async (
        typeStr,
        qtyToRestore,
        currentDeliveries
    ) => {
        if (qtyToRestore <= 0) return;
        const targetKey = normalizeType(typeStr);
        const matching = currentDeliveries
            .filter((d) => normalizeType(d.type) === targetKey)
            .sort((a, b) => Number(b.id) - Number(a.id));

        if (matching.length === 0) return;
        const target = matching[0];
        const nextStock = (Number(target.boxstock) || 0) + qtyToRestore;
        await updateDeliveryStockRecord(target, nextStock);
    };

    // ================= CHEMBUR FORM MODAL =================

    const closeChemburModal = () => {
        setChemburModalOpen(false);
        setEditChemburId(null);
        setEditingOriginalEntry(null);
        setChemburForm(emptyChemburForm());
    };

    const handleOpenChemburModal = () => {
        setEditChemburId(null);
        setEditingOriginalEntry(null);
        setChemburForm(emptyChemburForm());
        setChemburModalOpen(true);
    };

    const handleChemburChange = (e) => {
        const { name, value } = e.target;
        setChemburForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleChemburSubmit = async (e) => {
        e.preventDefault();

        const cleanType = chemburForm.type.trim();
        const cleanBoxStr = chemburForm.box.toString().trim();
        const boxQty = parseInt(cleanBoxStr, 10);

        if (!cleanType) {
            alert("Please select a product type");
            return;
        }

        if (!cleanBoxStr || Number.isNaN(boxQty) || boxQty <= 0) {
            alert("Please enter a valid positive box quantity");
            return;
        }

        const available = getAvailableStockForType(cleanType);

        if (!editChemburId) {
            if (boxQty > available) {
                alert(
                    `Insufficient Chembur Delivery stock for "${cleanType}". Available: ${available} boxes.`
                );
                return;
            }
        } else if (editingOriginalEntry) {
            const prevType = editingOriginalEntry.type || "";
            const prevQty = parseInt(editingOriginalEntry.box, 10) || 0;
            const sameType =
                normalizeType(prevType) === normalizeType(cleanType);

            if (sameType) {
                const extraNeeded = boxQty - prevQty;
                if (extraNeeded > available) {
                    alert(
                        `Insufficient Chembur Delivery stock for "${cleanType}". Extra available: ${available} boxes.`
                    );
                    return;
                }
            } else if (boxQty > available) {
                alert(
                    `Insufficient Chembur Delivery stock for "${cleanType}". Available: ${available} boxes.`
                );
                return;
            }
        }

        setSavingChembur(true);

        try {
            const url = editChemburId
                ? `${CHEMBUR_API_URL}/update/${editChemburId}`
                : `${CHEMBUR_API_URL}/create`;
            const method = editChemburId ? "PUT" : "POST";

            const response = await authFetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    type: cleanType,
                    box: String(boxQty)
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to save Chembur entry"
                );
            }

            // Deduct / adjust matching ChemburDelivery boxstock after save succeeds
            if (!editChemburId) {
                await deductDeliveryStock(cleanType, boxQty, deliveries);
            } else if (editingOriginalEntry) {
                const prevType = editingOriginalEntry.type || "";
                const prevQty = parseInt(editingOriginalEntry.box, 10) || 0;
                const sameType =
                    normalizeType(prevType) === normalizeType(cleanType);

                if (sameType) {
                    const diff = boxQty - prevQty;
                    if (diff > 0) {
                        await deductDeliveryStock(cleanType, diff, deliveries);
                    } else if (diff < 0) {
                        await restoreDeliveryStock(
                            cleanType,
                            Math.abs(diff),
                            deliveries
                        );
                    }
                } else {
                    await restoreDeliveryStock(prevType, prevQty, deliveries);
                    await deductDeliveryStock(cleanType, boxQty, deliveries);
                }
            }

            alert(
                result.message ||
                    (editChemburId
                        ? "Chembur entry updated successfully"
                        : "Chembur entry created & delivery stock updated!")
            );

            closeChemburModal();
            await fetchAllData();
        } catch (error) {
            console.error("Save Chembur Error:", error);
            alert(error.message);
            await fetchAllData();
        } finally {
            setSavingChembur(false);
        }
    };

    const handleEditChembur = async (id) => {
        try {
            const response = await authFetch(`${CHEMBUR_API_URL}/${id}`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Chembur entry not found");
            }

            const item = result.data;
            setEditChemburId(item.id);
            setEditingOriginalEntry(item);
            setChemburForm({
                type: item.type || "",
                box: item.box || ""
            });
            setChemburModalOpen(true);
        } catch (error) {
            alert(error.message);
        }
    };

    const handleDeleteChembur = async (entry) => {
        if (
            !window.confirm(
                `Delete Chembur entry #${entry.id} (${entry.type}) and restore ${entry.box} boxes to delivery stock?`
            )
        ) {
            return;
        }

        try {
            const response = await authFetch(
                `${CHEMBUR_API_URL}/delete/${entry.id}`,
                { method: "DELETE" }
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            const qty = parseInt(entry.box, 10) || 0;
            if (qty > 0 && entry.type) {
                await restoreDeliveryStock(entry.type, qty, deliveries);
            }

            alert(result.message || "Chembur entry deleted successfully");
            await fetchAllData();
        } catch (error) {
            alert(error.message);
            await fetchAllData();
        }
    };

    // ================= CHEMBUR DELIVERY MODAL =================

    const closeDeliveryModal = () => {
        setDeliveryModalOpen(false);
        setEditDeliveryId(null);
        setSelectedVehicleKey("");
        setDeliveryForm(emptyDeliveryForm());
    };

    const handleOpenDeliveryModal = () => {
        if (isChemburOnly) return;
        setEditDeliveryId(null);
        setSelectedVehicleKey("");
        setDeliveryForm(emptyDeliveryForm());
        fetchVehicles();
        setDeliveryModalOpen(true);
    };

    const handleDeliveryChange = (e) => {
        const { name, value } = e.target;
        setDeliveryForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleDeliverySubmit = async (e) => {
        e.preventDefault();
        if (isChemburOnly) return;

        const cleanType = deliveryForm.type.trim();
        const boxstock = parseInt(deliveryForm.boxstock, 10);
        const rate = Number(deliveryForm.rate);

        if (!editDeliveryId) {
            if (groupedVehicles.length === 0) {
                alert("Please first add the vehicle for to minus the stock.");
                return;
            }
            if (!selectedVehicleGroup) {
                alert("Please select a vehicle (date) to minus the stock.");
                return;
            }
        }

        if (!cleanType) {
            alert("Please select a product type");
            return;
        }

        if (Number.isNaN(boxstock) || boxstock < 0) {
            alert("Enter valid box stock (0 or more)");
            return;
        }

        if (Number.isNaN(rate) || rate <= 0) {
            alert("Enter valid rate");
            return;
        }

        const matchedProduct = products.find(
            (p) => normalizeType(p.name) === normalizeType(cleanType)
        );
        const requestedVehicleItems = [
            {
                productId: matchedProduct?.id ?? null,
                productName: cleanType,
                boxes: boxstock
            }
        ];

        if (!editDeliveryId) {
            const stockCheck = validateVehicleStockForDeduction(
                selectedVehicleGroup,
                requestedVehicleItems
            );
            if (!stockCheck.valid) {
                alert(stockCheck.message);
                return;
            }
        }

        setSavingDelivery(true);

        try {
            const url = editDeliveryId
                ? `${CHEMBUR_DELIVERY_API_URL}/update/${editDeliveryId}`
                : `${CHEMBUR_DELIVERY_API_URL}/create`;
            const method = editDeliveryId ? "PUT" : "POST";

            const response = await authFetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    type: cleanType,
                    boxstock,
                    rate
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to save Chembur delivery entry"
                );
            }

            if (!editDeliveryId && selectedVehicleGroup) {
                await deductVehicleStock(
                    selectedVehicleGroup,
                    requestedVehicleItems
                );
            }

            alert(
                result.message ||
                    (editDeliveryId
                        ? "Chembur delivery updated successfully"
                        : "Chembur delivery created & vehicle stock deducted!")
            );

            closeDeliveryModal();
            await fetchAllData();
        } catch (error) {
            console.error("Save Chembur Delivery Error:", error);
            alert(error.message);
        } finally {
            setSavingDelivery(false);
        }
    };

    const handleEditDelivery = async (id) => {
        if (isChemburOnly) return;
        try {
            const response = await authFetch(
                `${CHEMBUR_DELIVERY_API_URL}/${id}`
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Chembur delivery entry not found"
                );
            }

            const item = result.data;
            setEditDeliveryId(item.id);
            setDeliveryForm({
                type: item.type || "",
                boxstock: item.boxstock ?? "",
                rate: item.rate ?? ""
            });
            setDeliveryModalOpen(true);
        } catch (error) {
            alert(error.message);
        }
    };

    const handleDeleteDelivery = async (id) => {
        if (isChemburOnly) return;
        if (!window.confirm("Delete this Chembur delivery stock entry?")) return;

        try {
            const response = await authFetch(
                `${CHEMBUR_DELIVERY_API_URL}/delete/${id}`,
                { method: "DELETE" }
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            alert(
                result.message || "Chembur delivery entry deleted successfully"
            );
            await fetchAllData();
        } catch (error) {
            alert(error.message);
        }
    };

    const selectedChemburAvailable = chemburForm.type
        ? getAvailableStockForType(chemburForm.type)
        : null;

    const hasExactProductOption = (selectedType) =>
        products.some((p) => p.name === selectedType);

    return (
        <div className="chembur-container">
            {/* TOP HEADER WITH STACKED TOP-RIGHT BUTTONS */}
            <div className="chembur-header">
                <div>
                    <h2>Chembur Branch Management</h2>
                    <p>
                        First add stock in Chembur Delivery, then deduct boxes
                        via Add Chembur Form.
                    </p>
                    <div className="chembur-kpi-strip">
                        <span className="chembur-count">
                            Delivery Batches: {deliveries.length}
                        </span>
                        <span className="chembur-count chembur-count-amber">
                            Remaining Stock: {totalDeliveryStock} Boxes
                        </span>
                        <span className="chembur-count chembur-count-blue">
                            Issued Entries: {entries.length}
                        </span>
                    </div>
                </div>

                <div className="chembur-header-buttons">
                    <button
                        type="button"
                        className="chembur-open-form-btn"
                        onClick={handleOpenChemburModal}
                    >
                        <Plus size={18} />
                        Add Chembur Form
                    </button>

                    {!isChemburOnly && (
                        <button
                            type="button"
                            className="chembur-delivery-btn"
                            onClick={handleOpenDeliveryModal}
                        >
                            <Truck size={18} />
                            Chembur Delivery
                        </button>
                    )}
                </div>
            </div>

            {/* FILTER BAR */}
            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search product type or entry ID..."
                selects={[
                    {
                        id: "product",
                        label: "Product Type",
                        value: productFilter,
                        onChange: setProductFilter,
                        placeholder: "All Product Types",
                        options: productFilterOptions
                    },
                    {
                        id: "stockStatus",
                        label: "Stock Status",
                        value: stockStatusFilter,
                        onChange: setStockStatusFilter,
                        placeholder: "All Stock",
                        options: [
                            { value: "in_stock", label: "In Stock (>0 Boxes)" },
                            {
                                value: "out_of_stock",
                                label: "Out of Stock (0 Boxes)"
                            }
                        ]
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
                summaryText={`Stock: ${filteredDeliveries.length}/${deliveries.length} • Entries: ${filteredEntries.length}/${entries.length}`}
            />

            {/* CHEMBUR DELIVERY STOCK TABLE */}
            <div className="vehicle-table-card chembur-section-gap">
                <div className="table-heading">
                    <div className="chembur-table-title">
                        <Truck size={18} />
                        <h3>Chembur Delivery Stock</h3>
                    </div>

                    <button
                        type="button"
                        className="refresh-btn chembur-refresh-btn"
                        onClick={fetchAllData}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>

                <div className="table-responsive">
                    <table className="vehicle-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Product Type</th>
                                <th>Remaining Box Stock</th>
                                <th>Rate (₹)</th>
                                <th>Stock Value (₹)</th>
                                <th>Date</th>
                                <th>Created At</th>
                                {!isChemburOnly && <th>Actions</th>}
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={isChemburOnly ? 7 : 8}>
                                        Loading...
                                    </td>
                                </tr>
                            ) : filteredDeliveries.length === 0 ? (
                                <tr>
                                    <td colSpan={isChemburOnly ? 7 : 8}>
                                        {deliveries.length === 0
                                            ? isChemburOnly
                                                ? "No Chembur Delivery Stock Found."
                                                : 'No Chembur Delivery Stock Found — click "Chembur Delivery" to add stock first.'
                                            : "No delivery stock entries match your filter."}
                                    </td>
                                </tr>
                            ) : (
                                filteredDeliveries.map((item) => {
                                    const stockVal =
                                        (Number(item.boxstock) || 0) *
                                        (Number(item.rate) || 0);

                                    return (
                                        <tr key={item.id}>
                                            <td>{item.id}</td>
                                            <td>
                                                <strong>{item.type}</strong>
                                            </td>
                                            <td>
                                                <span
                                                    className={`stock-pill ${
                                                        Number(item.boxstock) ===
                                                        0
                                                            ? "stock-empty"
                                                            : "stock-ok"
                                                    }`}
                                                >
                                                    {item.boxstock} Boxes
                                                </span>
                                            </td>
                                            <td>
                                                ₹
                                                {Number(item.rate || 0).toFixed(
                                                    2
                                                )}
                                            </td>
                                            <td>
                                                <strong>
                                                    ₹{stockVal.toFixed(2)}
                                                </strong>
                                            </td>
                                            <td>
                                                {item.date
                                                    ? new Date(
                                                          item.date
                                                      ).toLocaleDateString(
                                                          "en-IN"
                                                      )
                                                    : "-"}
                                            </td>
                                            <td>
                                                {item.createdAt
                                                    ? new Date(
                                                          item.createdAt
                                                      ).toLocaleString("en-IN")
                                                    : "-"}
                                            </td>
                                            {!isChemburOnly && (
                                                <td>
                                                    <div className="action-buttons">
                                                        <button
                                                            type="button"
                                                            className="edit-btn"
                                                            onClick={() =>
                                                                handleEditDelivery(
                                                                    item.id
                                                                )
                                                            }
                                                        >
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="delete-btn"
                                                            onClick={() =>
                                                                handleDeleteDelivery(
                                                                    item.id
                                                                )
                                                            }
                                                        >
                                                            Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {filteredDeliveries.length > 0 && (
                    <div className="chembur-table-footer">
                        <span>
                            Total Remaining Stock:{" "}
                            <strong>{filteredDeliveryStock} Boxes</strong>
                        </span>
                        <span>
                            Total Stock Value:{" "}
                            <strong>₹{filteredDeliveryAmount.toFixed(2)}</strong>
                        </span>
                    </div>
                )}
            </div>

            {/* ADDED CHEMBUR ENTRIES TABLE */}
            <div className="vehicle-table-card">
                <div className="table-heading">
                    <div className="chembur-table-title">
                        <PackageCheck size={18} />
                        <h3>Chembur Entries List (Deducted from Stock)</h3>
                    </div>

                    <button
                        type="button"
                        className="refresh-btn chembur-refresh-btn"
                        onClick={fetchAllData}
                    >
                        <RefreshCw size={14} />
                        Refresh
                    </button>
                </div>

                <div className="table-responsive">
                    <table className="vehicle-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Product Type</th>
                                <th>Boxes</th>
                                <th>Date</th>
                                <th>Created At</th>
                                <th>Updated At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="7">Loading...</td>
                                </tr>
                            ) : filteredEntries.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        {entries.length === 0
                                            ? "No Chembur Entries Found"
                                            : "No Chembur entries match your filter"}
                                    </td>
                                </tr>
                            ) : (
                                filteredEntries.map((entry) => (
                                    <tr key={entry.id}>
                                        <td>{entry.id}</td>
                                        <td>
                                            <strong>{entry.type}</strong>
                                        </td>
                                        <td>{entry.box}</td>
                                        <td>
                                            {entry.date
                                                ? new Date(
                                                      entry.date
                                                  ).toLocaleDateString("en-IN")
                                                : "-"}
                                        </td>
                                        <td>
                                            {entry.createdAt
                                                ? new Date(
                                                      entry.createdAt
                                                  ).toLocaleString("en-IN")
                                                : "-"}
                                        </td>
                                        <td>
                                            {entry.updatedAt
                                                ? new Date(
                                                      entry.updatedAt
                                                  ).toLocaleString("en-IN")
                                                : "-"}
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    type="button"
                                                    className="edit-btn"
                                                    onClick={() =>
                                                        handleEditChembur(
                                                            entry.id
                                                        )
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className="delete-btn"
                                                    onClick={() =>
                                                        handleDeleteChembur(
                                                            entry
                                                        )
                                                    }
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL 1: ADD / EDIT CHEMBUR FORM (DEDUCTS FROM CHEMBUR DELIVERY) */}
            <ModalDialog
                open={chemburModalOpen}
                labelledBy="chembur-form-title"
                className="chembur-form-dialog"
                onClose={closeChemburModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editChemburId
                                ? `Edit Chembur #${editChemburId}`
                                : "Add Chembur Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close Chembur form"
                            onClick={closeChemburModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleChemburSubmit}>
                        <div className="chembur-modal-body">
                            <h1 id="chembur-form-title">
                                {editChemburId
                                    ? "Update Chembur Entry"
                                    : "Add Chembur Entry"}
                            </h1>
                            <p className="chembur-modal-subtitle">
                                Selecting a product and entering boxes will
                                automatically minus from Chembur Delivery stock.
                            </p>

                            <div className="chembur-form-fields">
                                <div className="form-group">
                                    <label htmlFor="chembur-type-select">
                                        Type (Product) *
                                    </label>
                                    <select
                                        id="chembur-type-select"
                                        name="type"
                                        value={chemburForm.type}
                                        onChange={handleChemburChange}
                                        autoFocus
                                        required
                                    >
                                        <option value="">
                                            -- Select Product --
                                        </option>
                                        {chemburForm.type &&
                                            !hasExactProductOption(
                                                chemburForm.type
                                            ) && (
                                                <option
                                                    value={chemburForm.type}
                                                >
                                                    {chemburForm.type}
                                                </option>
                                            )}
                                        {products.map((product) => {
                                            const avail =
                                                getAvailableStockForType(
                                                    product.name
                                                );
                                            return (
                                                <option
                                                    key={product.id}
                                                    value={product.name}
                                                >
                                                    {product.name}
                                                    {product.weightofbox
                                                        ? ` (${product.weightofbox})`
                                                        : ""}
                                                    {` — Stock: ${avail}`}
                                                </option>
                                            );
                                        })}
                                    </select>
                                </div>

                                {selectedChemburAvailable !== null && (
                                    <div
                                        className={`chembur-stock-hint ${
                                            selectedChemburAvailable > 0
                                                ? "hint-ok"
                                                : "hint-warn"
                                        }`}
                                    >
                                        Available in Chembur Delivery:{" "}
                                        <strong>
                                            {selectedChemburAvailable} Boxes
                                        </strong>
                                    </div>
                                )}

                                <div className="form-group">
                                    <label htmlFor="chembur-box-input">
                                        Box *
                                    </label>
                                    <input
                                        id="chembur-box-input"
                                        type="number"
                                        min="1"
                                        step="1"
                                        name="box"
                                        placeholder="Enter number of boxes"
                                        value={chemburForm.box}
                                        onChange={handleChemburChange}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                className="cancel-btn"
                                onClick={closeChemburModal}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="chembur-save-btn"
                                disabled={savingChembur}
                            >
                                {savingChembur
                                    ? "Saving..."
                                    : editChemburId
                                        ? "Update Entry"
                                        : "Save Entry"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>

            {/* MODAL 2: CHEMBUR DELIVERY FORM (ADDS AVAILABLE STOCK - NON-CHEMBUR USERS ONLY) */}
            {!isChemburOnly && (
            <ModalDialog
                open={deliveryModalOpen}
                labelledBy="chembur-delivery-form-title"
                className="chembur-form-dialog"
                onClose={closeDeliveryModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editDeliveryId
                                ? `Edit Delivery #${editDeliveryId}`
                                : "Chembur Delivery Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close Chembur delivery form"
                            onClick={closeDeliveryModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleDeliverySubmit}>
                        <div className="chembur-modal-body">
                            <h1 id="chembur-delivery-form-title">
                                {editDeliveryId
                                    ? "Update Chembur Delivery"
                                    : "Add Chembur Delivery"}
                            </h1>
                            <p className="chembur-modal-subtitle">
                                Add incoming product stock and rate for Chembur
                                branch.
                            </p>

                            <div className="chembur-form-fields">
                                {!editDeliveryId && (
                                    <>
                                        <div className="form-group">
                                            <label htmlFor="chembur-delivery-vehicle-select">
                                                Vehicle (Date) *
                                            </label>
                                            <select
                                                id="chembur-delivery-vehicle-select"
                                                value={selectedVehicleKey}
                                                onChange={(e) =>
                                                    setSelectedVehicleKey(
                                                        e.target.value
                                                    )
                                                }
                                                disabled={
                                                    groupedVehicles.length === 0
                                                }
                                                required
                                            >
                                                <option value="">
                                                    {groupedVehicles.length ===
                                                    0
                                                        ? "-- No Vehicle Available --"
                                                        : "-- Select Vehicle (Date) --"}
                                                </option>
                                                {groupedVehicles.map(
                                                    (vGroup) => (
                                                        <option
                                                            key={vGroup.groupKey}
                                                            value={
                                                                vGroup.groupKey
                                                            }
                                                        >
                                                            {formatVehicleDropdownLabel(
                                                                vGroup
                                                            )}
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </div>

                                        {groupedVehicles.length === 0 && (
                                            <div
                                                className="vehicle-required-alert"
                                                role="alert"
                                            >
                                                Please first add the vehicle for
                                                to minus the stock.
                                            </div>
                                        )}

                                        {selectedVehicleGroup && (
                                            <div className="vehicle-stock-preview">
                                                <span className="vehicle-stock-preview-title">
                                                    Selected Vehicle Stock (
                                                    {
                                                        selectedVehicleGroup
                                                            .primary.driverName
                                                    }{" "}
                                                    —{" "}
                                                    {
                                                        selectedVehicleGroup.formattedDate
                                                    }
                                                    ):
                                                </span>
                                                <div className="vehicle-stock-chips">
                                                    {selectedVehicleStockList.map(
                                                        (item) => (
                                                            <span
                                                                key={item.key}
                                                                className="vehicle-stock-chip"
                                                            >
                                                                {
                                                                    item.productName
                                                                }
                                                                :{" "}
                                                                <strong>
                                                                    {item.stock}{" "}
                                                                    boxes
                                                                </strong>
                                                            </span>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}

                                <div className="form-group">
                                    <label htmlFor="delivery-type-select">
                                        Type (Product) *
                                    </label>
                                    <select
                                        id="delivery-type-select"
                                        name="type"
                                        value={deliveryForm.type}
                                        onChange={handleDeliveryChange}
                                        autoFocus
                                        required
                                    >
                                        <option value="">
                                            -- Select Product --
                                        </option>
                                        {deliveryForm.type &&
                                            !hasExactProductOption(
                                                deliveryForm.type
                                            ) && (
                                                <option
                                                    value={deliveryForm.type}
                                                >
                                                    {deliveryForm.type}
                                                </option>
                                            )}
                                        {products.map((product) => (
                                            <option
                                                key={product.id}
                                                value={product.name}
                                            >
                                                {product.name}
                                                {product.weightofbox
                                                    ? ` (${product.weightofbox})`
                                                    : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="delivery-boxstock-input">
                                        Box Stock *
                                    </label>
                                    <input
                                        id="delivery-boxstock-input"
                                        type="number"
                                        min="0"
                                        step="1"
                                        name="boxstock"
                                        placeholder="Enter box stock"
                                        value={deliveryForm.boxstock}
                                        onChange={handleDeliveryChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="delivery-rate-input">
                                        Rate (₹) *
                                    </label>
                                    <input
                                        id="delivery-rate-input"
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        name="rate"
                                        placeholder="Enter rate per box"
                                        value={deliveryForm.rate}
                                        onChange={handleDeliveryChange}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                className="cancel-btn"
                                onClick={closeDeliveryModal}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="chembur-delivery-save-btn"
                                disabled={savingDelivery}
                            >
                                {savingDelivery
                                    ? "Saving..."
                                    : editDeliveryId
                                        ? "Update Delivery"
                                        : "Save Delivery"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>
            )}
        </div>
    );
};

export default Chembur;
