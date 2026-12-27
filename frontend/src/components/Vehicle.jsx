
import React, { useEffect, useMemo, useState } from "react";
import { Eye, Plus, Printer, X } from "lucide-react";
import "../css/Vehicle.css";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";
import VehicleSlipModal from "./VehicleSlipModal";
import VehicleProductsModal from "./VehicleProductsModal";
import {
    downloadVehicleSlipPdf,
    groupVehicleEntries,
    parseBoxWeightInKg
} from "../utils/vehicleSlipPdf";
import {
    getPermanentGroupedVehicles,
    syncPermanentVehicleHistory,
    upsertPermanentVehicleRecord
} from "../utils/vehicleStock";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText
} from "../utils/filters";
import { authFetch } from "../utils/auth";

const VEHICLE_API_URL = "http://localhost:8081/api/vehicle";
const PRODUCT_API_URL = "http://localhost:8081/api/products";
const STORAGE_KEY = "uttam_bakery_vehicle_draft_v3";

const emptyBoxRow = () => ({
    boxes: "",
    productId: "",
    rate: "",
    savedId: null
});

const getInitialDraft = () => {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) return JSON.parse(saved);
    } catch (error) {
        console.error("Draft loading error:", error);
    }

    return {
        driverName: "",
        vehicleOwnerName: "",
        boxRows: [emptyBoxRow()]
    };
};

const Vehicle = () => {

    const initialDraft = getInitialDraft();

    const [vehicles, setVehicles] = useState([]);
    const [products, setProducts] = useState([]);

    const [driverName, setDriverName] = useState(
        initialDraft.driverName || ""
    );

    const [vehicleOwnerName, setVehicleOwnerName] = useState(
        initialDraft.vehicleOwnerName || ""
    );

    const [boxRows, setBoxRows] = useState(
        initialDraft.boxRows?.length
            ? initialDraft.boxRows
            : [emptyBoxRow()]
    );

    const [editId, setEditId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formModalOpen, setFormModalOpen] = useState(false);
    const [slipModalState, setSlipModalState] = useState(null);
    const [productsModalState, setProductsModalState] = useState(null);
    const [permanentGroups, setPermanentGroups] = useState(() =>
        getPermanentGroupedVehicles()
    );

    const [searchQuery, setSearchQuery] = useState("");
    const [driverFilter, setDriverFilter] = useState("");
    const [productFilter, setProductFilter] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const groupedVehicles = useMemo(
        () => groupVehicleEntries(vehicles),
        [vehicles]
    );

    const driverOptions = useMemo(() => {
        const seen = new Map();
        for (const group of [...permanentGroups, ...groupedVehicles]) {
            const name = (group?.primary?.driverName || "").trim();
            if (!name) continue;
            const key = normalizeFilterText(name);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: name });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [permanentGroups, groupedVehicles]);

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
        for (const group of [...permanentGroups, ...groupedVehicles]) {
            for (const item of group.items || []) {
                const name = (item?.type || item?.product?.name || "").trim();
                if (!name) continue;
                const key = normalizeFilterText(name);
                if (!seen.has(key)) {
                    seen.set(key, { value: key, label: name });
                }
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [products, permanentGroups, groupedVehicles]);

    const matchesVehicleGroupFilter = (group) => {
        const primary = group?.primary || {};
        if (
            driverFilter &&
            normalizeFilterText(primary.driverName) !== driverFilter
        ) {
            return false;
        }
        if (
            productFilter &&
            !(group.items || []).some(
                (item) =>
                    normalizeFilterText(item?.type || item?.product?.name) ===
                    productFilter
            )
        ) {
            return false;
        }
        if (!matchesDateRange(primary.createdAt, dateFrom, dateTo)) {
            return false;
        }
        const itemKeywords = (group.items || []).flatMap((item) => [
            item?.id,
            item?.type,
            item?.product?.name
        ]);
        return matchesSearchQuery(searchQuery, [
            primary.id,
            primary.driverName,
            primary.vehicleOwnerName,
            ...itemKeywords
        ]);
    };

    const filteredPermanentGroups = permanentGroups.filter(
        matchesVehicleGroupFilter
    );

    const filteredGroupedVehicles = groupedVehicles.filter(
        matchesVehicleGroupFilter
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() || driverFilter || productFilter || dateFrom || dateTo
    );
    const clearFilters = () => {
        setSearchQuery("");
        setDriverFilter("");
        setProductFilter("");
        setDateFrom("");
        setDateTo("");
    };

    const activeSlipGroup = useMemo(() => {
        if (!slipModalState?.ids) return null;
        const pool =
            slipModalState.source === "permanent"
                ? permanentGroups
                : groupedVehicles;
        return (
            pool.find((g) =>
                g.items.some((item) => slipModalState.ids.includes(item.id))
            ) || null
        );
    }, [groupedVehicles, permanentGroups, slipModalState]);

    const activeProductsGroup = useMemo(() => {
        if (!productsModalState?.ids) return null;
        const pool =
            productsModalState.source === "permanent"
                ? permanentGroups
                : groupedVehicles;
        return (
            pool.find((g) =>
                g.items.some((item) => productsModalState.ids.includes(item.id))
            ) || null
        );
    }, [groupedVehicles, permanentGroups, productsModalState]);

    // AUTO SAVE DRAFT
    useEffect(() => {
        if (!editId) {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    driverName,
                    vehicleOwnerName,
                    boxRows
                })
            );
        }
    }, [driverName, vehicleOwnerName, boxRows, editId]);

    // FETCH VEHICLES
    const fetchVehicles = async () => {
        try {
            setLoading(true);

            const response = await authFetch(
                `${VEHICLE_API_URL}/showAll`
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch vehicles");
            }

            const list = result.data || [];
            setVehicles(list);
            syncPermanentVehicleHistory(list);
            setPermanentGroups(getPermanentGroupedVehicles());

        } catch (error) {
            console.error(error);
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // FETCH PRODUCTS
    const fetchProducts = async () => {
        try {
            const response = await authFetch(
                `${PRODUCT_API_URL}/showAll`
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error("Failed to fetch products");
            }

            setProducts(result.data || []);

        } catch (error) {
            console.error(error);
        }
    };

    // ADD ROW
    const handleAddBox = () => {
        setBoxRows(prev => [...prev, emptyBoxRow()]);
    };

    // REMOVE ROW
    const handleRemoveBox = async (index) => {

        const row = boxRows[index];

        if (row.savedId) {

            const confirmDelete = window.confirm(
                "Delete this saved vehicle entry?"
            );

            if (!confirmDelete) return;

            try {
                const response = await authFetch(
                    `${VEHICLE_API_URL}/delete/${row.savedId}`,
                    { method: "DELETE" }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || "Delete failed");
                }

            } catch (error) {
                alert(error.message);
                return;
            }
        }

        setBoxRows(prev => {
            const updated = prev.filter((_, i) => i !== index);
            return updated.length ? updated : [emptyBoxRow()];
        });

        fetchVehicles();
    };

    // CHANGE ROW
    const handleRowChange = (index, field, value) => {

        setBoxRows(prev =>
            prev.map((row, i) =>
                i === index
                    ? { ...row, [field]: value }
                    : row
            )
        );
    };

    // PRODUCT FOR ROW
    const getSelectedProduct = (row) => {
        return products.find(
            p => String(p.id) === String(row.productId)
        );
    };

    // ROW CALCULATIONS
    const getRowTotal = (row) => {
        return (
            (Number(row.boxes) || 0) *
            (Number(row.rate) || 0)
        );
    };

    const getRowWeight = (row) => {

        const product = getSelectedProduct(row);

        const weight = product
            ? parseBoxWeightInKg(product.weightofbox)
            : 0;

        return (Number(row.boxes) || 0) * weight;
    };

    // TOTAL STOCK
    const totalStock = boxRows.reduce(
        (sum, row) => sum + (Number(row.boxes) || 0),
        0
    );

    // TOTAL WEIGHT
    const totalWeight = boxRows.reduce(
        (sum, row) => sum + getRowWeight(row),
        0
    );

    // TOTAL AMOUNT
    const totalAmount = boxRows.reduce(
        (sum, row) => sum + getRowTotal(row),
        0
    );

    // CREATE PAYLOAD
    const getPayload = (row) => {

        const product = getSelectedProduct(row);

        return {
            driverName: driverName.trim(),
            vehicleOwnerName: vehicleOwnerName.trim(),

            product: {
                id: Number(row.productId)
            },

            boxs: String(row.boxes),

            type: product?.type || product?.name || "",

            stock: Number(row.boxes),

            rate: Number(row.rate)
        };
    };

    // RESET
    const clearDraftAndReset = () => {

        localStorage.removeItem(STORAGE_KEY);

        setDriverName("");
        setVehicleOwnerName("");
        setBoxRows([emptyBoxRow()]);
        setEditId(null);
    };

    // FINAL SUBMIT
    const handleFinalSubmit = async (e) => {

        e.preventDefault();

        if (!driverName.trim()) {
            alert("Driver name is required");
            return;
        }

        for (let i = 0; i < boxRows.length; i++) {

            const row = boxRows[i];

            if (!row.productId) {
                alert(`Please select product in row ${i + 1}`);
                return;
            }

            if (!row.boxes || Number(row.boxes) <= 0) {
                alert(`Enter valid boxes in row ${i + 1}`);
                return;
            }

            if (!row.rate || Number(row.rate) <= 0) {
                alert(`Enter valid rate in row ${i + 1}`);
                return;
            }
        }

        setSaving(true);

        try {

            for (const row of boxRows) {

                const payload = getPayload(row);

                const url = row.savedId
                    ? `${VEHICLE_API_URL}/update/${row.savedId}`
                    : `${VEHICLE_API_URL}/create`;

                const method = row.savedId ? "PUT" : "POST";

                const response = await authFetch(url, {
                    method,
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || "Vehicle save failed"
                    );
                }

                if (result?.data) {
                    upsertPermanentVehicleRecord(result.data);
                }
            }

            alert(
                editId
                    ? "Vehicle Updated Successfully"
                    : "Vehicle Entries Saved Successfully"
            );

            clearDraftAndReset();
            setFormModalOpen(false);
            await fetchVehicles();

        } catch (error) {
            console.error(error);
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    // EDIT
    const handleEdit = async (id) => {

        try {

            const response = await authFetch(
                `${VEHICLE_API_URL}/${id}`
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Vehicle not found");
            }

            const vehicle = result.data;

            setEditId(id);

            setDriverName(vehicle.driverName || "");

            setVehicleOwnerName(
                vehicle.vehicleOwnerName || ""
            );

            setBoxRows([{
                boxes: vehicle.boxs || vehicle.stock || "",
                productId: vehicle.product?.id
                    ? String(vehicle.product.id)
                    : "",
                rate: vehicle.rate || "",
                savedId: vehicle.id
            }]);

            setFormModalOpen(true);

        } catch (error) {
            alert(error.message);
        }
    };

    // DELETE SINGLE ROW
    const handleDelete = async (id) => {

        if (!window.confirm("Delete this product entry?")) return;

        try {

            const response = await authFetch(
                `${VEHICLE_API_URL}/delete/${id}`,
                { method: "DELETE" }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            alert("Product Entry Deleted Successfully");

            await fetchVehicles();

        } catch (error) {
            alert(error.message);
        }
    };

    // DELETE GROUPED VEHICLE ENTRY
    const handleDeleteGroup = async (group) => {

        const count = group?.items?.length || 0;

        if (
            !window.confirm(
                `Delete this vehicle entry (${count} ${count === 1 ? "product" : "products"})?`
            )
        ) {
            return;
        }

        try {

            for (const item of group.items) {

                const response = await authFetch(
                    `${VEHICLE_API_URL}/delete/${item.id}`,
                    { method: "DELETE" }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || "Delete failed");
                }
            }

            alert("Vehicle Entry Deleted Successfully");

            await fetchVehicles();

        } catch (error) {
            alert(error.message);
            await fetchVehicles();
        }
    };

    // EDIT FROM PRODUCTS MODAL
    const handleEditFromModal = async (id) => {
        setProductsModalState(null);
        await handleEdit(id);
    };

    // CANCEL EDIT
    const handleCancelEdit = () => {

        const draft = getInitialDraft();

        setEditId(null);
        setDriverName(draft.driverName || "");
        setVehicleOwnerName(draft.vehicleOwnerName || "");
        setBoxRows(draft.boxRows?.length
            ? draft.boxRows
            : [emptyBoxRow()]
        );
        setFormModalOpen(false);
    };

    const handleOpenFormModal = () => {
        if (editId) {
            const draft = getInitialDraft();
            setEditId(null);
            setDriverName(draft.driverName || "");
            setVehicleOwnerName(draft.vehicleOwnerName || "");
            setBoxRows(draft.boxRows?.length
                ? draft.boxRows
                : [emptyBoxRow()]
            );
        }
        setFormModalOpen(true);
    };

    const handleCloseFormModal = () => {
        if (editId) {
            handleCancelEdit();
        } else {
            setFormModalOpen(false);
        }
    };

    // RESET FORM
    const handleReset = () => {

        if (window.confirm("Clear current form?")) {
            clearDraftAndReset();
        }
    };

    // INITIAL LOAD
    useEffect(() => {
        fetchVehicles();
        fetchProducts();
    }, []);

    const savedCount = boxRows.filter(row => row.savedId).length;

    return (

        <div className="vehicle-container">

            <div className="vehicle-header">

                <div>
                    <h2>Vehicle & Stock Management</h2>
                    <p>Manage incoming vehicle stock, boxes and product details.</p>
                </div>

                <div className="module-header-actions">

                    {!editId && savedCount > 0 && (
                        <span className="draft-saved-badge">
                            Saved Entries: {savedCount}
                        </span>
                    )}

                    <span className="vehicle-count">
                        Total Entries: {groupedVehicles.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-btn module-open-form-amber"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        Add Vehicle
                    </button>

                </div>

            </div>

            {/* FILTER BAR */}

            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search driver, owner, product, or entry ID..."
                selects={[
                    {
                        id: "driver",
                        label: "Driver / Gaadi",
                        value: driverFilter,
                        onChange: setDriverFilter,
                        placeholder: "All Drivers",
                        options: driverOptions
                    },
                    {
                        id: "product",
                        label: "Product Type",
                        value: productFilter,
                        onChange: setProductFilter,
                        placeholder: "All Products",
                        options: productFilterOptions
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
                summaryText={`Live: ${filteredGroupedVehicles.length}/${groupedVehicles.length} • Permanent: ${filteredPermanentGroups.length}/${permanentGroups.length}`}
            />

            {/* TOP PERMANENT ALL VEHICLE LIST (NO DELETE OPTION) */}

            <div className="vehicle-table-card" style={{ marginBottom: "24px" }}>

                <div className="table-heading">

                    <div>
                        <h3 style={{ margin: 0 }}>All Vehicle List (Permanent Record)</h3>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                            Every vehicle ever added is stored permanently here without delete options.
                        </p>
                    </div>

                    <span className="vehicle-count">
                        Total Added: {permanentGroups.length}
                    </span>

                </div>

                <div className="table-responsive">

                    <table className="vehicle-table">

                        <thead>
                            <tr>
                                <th>Slip</th>
                                <th>ID</th>
                                <th>Driver Name</th>
                                <th>Owner Name</th>
                                <th>Total Boxes</th>
                                <th>Product</th>
                                <th>Total Weight</th>
                                <th>Total Amount (₹)</th>
                                <th>Created At</th>
                            </tr>
                        </thead>

                        <tbody>

                            {filteredPermanentGroups.length === 0 ? (

                                <tr>
                                    <td colSpan="9">
                                        {permanentGroups.length === 0
                                            ? "No Vehicles Added Yet"
                                            : "No permanent records match your filter"}
                                    </td>
                                </tr>

                            ) : (

                                filteredPermanentGroups.map(group => {

                                    const { primary, items } = group;
                                    const itemIds = items.map(item => item.id);

                                    return (

                                        <tr key={`perm-${group.groupKey}`}>

                                            <td>
                                                <div className="slip-row-icons">
                                                    <button
                                                        type="button"
                                                        className="icon-action-btn view-slip-btn"
                                                        title="View Slip"
                                                        aria-label={`View permanent slip for entry ${primary.id}`}
                                                        onClick={() =>
                                                            setSlipModalState({
                                                                ids: itemIds,
                                                                source: "permanent"
                                                            })
                                                        }
                                                    >
                                                        <Eye size={16} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-action-btn print-slip-btn"
                                                        title="Download PDF Slip"
                                                        aria-label={`Download PDF slip for entry ${primary.id}`}
                                                        onClick={() => downloadVehicleSlipPdf(group)}
                                                    >
                                                        <Printer size={16} />
                                                    </button>
                                                </div>
                                            </td>

                                            <td>{primary.id}</td>
                                            <td>{primary.driverName}</td>
                                            <td>{primary.vehicleOwnerName || "-"}</td>
                                            <td>
                                                <strong>{group.totalBoxes}</strong>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="show-products-btn"
                                                    title="Show added products"
                                                    aria-label={`Show ${items.length} products for permanent entry ${primary.id}`}
                                                    onClick={() =>
                                                        setProductsModalState({
                                                            ids: itemIds,
                                                            source: "permanent"
                                                        })
                                                    }
                                                >
                                                    <Eye size={15} />
                                                    <span>Show ({items.length})</span>
                                                </button>
                                            </td>

                                            <td>{group.totalWeightKg.toFixed(2)} kg</td>

                                            <td>
                                                <strong>₹{group.totalAmount.toFixed(2)}</strong>
                                            </td>

                                            <td>{group.formattedDate}</td>

                                        </tr>

                                    );
                                })

                            )}

                        </tbody>

                    </table>

                </div>

            </div>

            {/* ACTIVE LIVE STOCK TABLE */}

            <div className="vehicle-table-card">

                <div className="table-heading">

                    <div>
                        <h3 style={{ margin: 0 }}>Vehicle Entries List (Live Stock)</h3>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                            Stock reduces automatically on Sales &amp; Chembur deliveries and detaches when empty.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="refresh-btn"
                        onClick={fetchVehicles}
                    >
                        Refresh
                    </button>

                </div>

                <div className="table-responsive">

                    <table className="vehicle-table">

                        <thead>
                            <tr>
                                <th>Slip</th>
                                <th>ID</th>
                                <th>Driver Name</th>
                                <th>Owner Name</th>
                                <th>Total Boxes</th>
                                <th>Product</th>
                                <th>Total Stock</th>
                                <th>Total Weight</th>
                                <th>Total Amount (₹)</th>
                                <th>Created At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (

                                <tr>
                                    <td colSpan="11">Loading...</td>
                                </tr>

                            ) : filteredGroupedVehicles.length === 0 ? (

                                <tr>
                                    <td colSpan="11">
                                        {groupedVehicles.length === 0
                                            ? "No Active Vehicle Stock Found"
                                            : "No live vehicle entries match your filter"}
                                    </td>
                                </tr>

                            ) : (

                                filteredGroupedVehicles.map(group => {

                                    const { primary, items } = group;
                                    const itemIds = items.map(item => item.id);

                                    return (

                                        <tr key={group.groupKey}>

                                            <td>
                                                <div className="slip-row-icons">
                                                    <button
                                                        type="button"
                                                        className="icon-action-btn view-slip-btn"
                                                        title="View Combined Slip"
                                                        aria-label={`View slip for vehicle entry ${primary.id}`}
                                                        onClick={() =>
                                                            setSlipModalState({
                                                                ids: itemIds,
                                                                source: "live"
                                                            })
                                                        }
                                                    >
                                                        <Eye size={16} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-action-btn print-slip-btn"
                                                        title="Download Combined PDF Slip"
                                                        aria-label={`Download PDF slip for vehicle entry ${primary.id}`}
                                                        onClick={() => downloadVehicleSlipPdf(group)}
                                                    >
                                                        <Printer size={16} />
                                                    </button>
                                                </div>
                                            </td>

                                            <td>{primary.id}</td>
                                            <td>{primary.driverName}</td>
                                            <td>{primary.vehicleOwnerName || "-"}</td>
                                            <td>
                                                <strong>{group.totalBoxes}</strong>
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="show-products-btn"
                                                    title="Show all products in this entry"
                                                    aria-label={`Show ${items.length} products for entry ${primary.id}`}
                                                    onClick={() =>
                                                        setProductsModalState({
                                                            ids: itemIds,
                                                            source: "live"
                                                        })
                                                    }
                                                >
                                                    <Eye size={15} />
                                                    <span>Show ({items.length})</span>
                                                </button>
                                            </td>

                                            <td>
                                                <strong>{group.totalStock}</strong>
                                            </td>

                                            <td>{group.totalWeightKg.toFixed(2)} kg</td>

                                            <td>
                                                <strong>₹{group.totalAmount.toFixed(2)}</strong>
                                            </td>

                                            <td>{group.formattedDate}</td>

                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        type="button"
                                                        className="delete-btn"
                                                        onClick={() => handleDeleteGroup(group)}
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

            <VehicleSlipModal
                group={activeSlipGroup}
                onClose={() => setSlipModalState(null)}
            />

            <VehicleProductsModal
                group={activeProductsGroup}
                readOnly={productsModalState?.source === "permanent"}
                onClose={() => setProductsModalState(null)}
                onEditItem={handleEditFromModal}
                onDeleteItem={handleDelete}
            />

            {/* POPUP VEHICLE FORM MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="vehicle-form-title"
                className="form-modal-dialog"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editId ? `Edit Vehicle #${editId}` : "Vehicle Entry Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close vehicle form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleFinalSubmit}>
                        <div className="form-modal-body">
                            <div className="form-card-top">
                                <h1 id="vehicle-form-title">
                                    {editId ? "Update Vehicle Entry" : "Add Vehicle Entry"}
                                </h1>

                                {!editId && (
                                    <span className="auto-persist-tag">
                                        ● Draft Auto-Saved
                                    </span>
                                )}
                            </div>

                            <div className="vehicle-single-grid">
                                <div className="form-group">
                                    <label>Driver Name *</label>
                                    <input
                                        type="text"
                                        placeholder="Enter driver name"
                                        value={driverName}
                                        onChange={e => setDriverName(e.target.value)}
                                        autoFocus
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Vehicle Owner Name</label>
                                    <input
                                        type="text"
                                        placeholder="Enter vehicle owner name"
                                        value={vehicleOwnerName}
                                        onChange={e => setVehicleOwnerName(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* DYNAMIC ROWS */}
                            <div className="lines-section">
                                <div className="lines-section-header">
                                    <h4>Boxes &amp; Product Type</h4>

                                    <button
                                        type="button"
                                        className="auto-add-btn"
                                        onClick={handleAddBox}
                                    >
                                        + Add Boxes
                                    </button>
                                </div>

                                {boxRows.map((row, index) => (
                                    <div className="line-dynamic-card" key={index}>
                                        <div className="line-dynamic-row">
                                            <div className="form-group">
                                                <label>Number of Boxes *</label>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    placeholder="Enter boxes"
                                                    value={row.boxes}
                                                    onChange={e =>
                                                        handleRowChange(
                                                            index,
                                                            "boxes",
                                                            e.target.value
                                                        )
                                                    }
                                                    required
                                                />
                                            </div>

                                            <div className="form-group">
                                                <label>Product *</label>
                                                <select
                                                    value={row.productId}
                                                    onChange={e =>
                                                        handleRowChange(
                                                            index,
                                                            "productId",
                                                            e.target.value
                                                        )
                                                    }
                                                    required
                                                >
                                                    <option value="">
                                                        -- Select Product --
                                                    </option>

                                                    {products.map(product => (
                                                        <option
                                                            key={product.id}
                                                            value={product.id}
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
                                                <label>Rate (₹ per box) *</label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0.01"
                                                    placeholder="Enter rate"
                                                    value={row.rate}
                                                    onChange={e =>
                                                        handleRowChange(
                                                            index,
                                                            "rate",
                                                            e.target.value
                                                        )
                                                    }
                                                    required
                                                />
                                            </div>

                                            <div className="form-group">
                                                <label>Total Amount</label>
                                                <input
                                                    type="text"
                                                    value={`₹ ${getRowTotal(row).toFixed(2)}`}
                                                    readOnly
                                                    className="readonly-input"
                                                />
                                            </div>

                                            {boxRows.length > 1 && (
                                                <button
                                                    type="button"
                                                    className="remove-row-btn"
                                                    onClick={() => handleRemoveBox(index)}
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* CALCULATIONS */}
                            <div className="auto-calc-grid">
                                <div className="calc-box">
                                    <span className="calc-label">
                                        Total Stock (Boxes)
                                    </span>
                                    <input
                                        type="number"
                                        value={totalStock}
                                        readOnly
                                        className="readonly-input"
                                    />
                                </div>

                                <div className="calc-box">
                                    <span className="calc-label">
                                        Total Weight (kg)
                                    </span>
                                    <input
                                        type="text"
                                        value={`${totalWeight.toFixed(2)} kg`}
                                        readOnly
                                        className="readonly-input"
                                    />
                                </div>

                                <div className="calc-box">
                                    <span className="calc-label">
                                        Grand Total Amount
                                    </span>
                                    <input
                                        type="text"
                                        value={`₹ ${totalAmount.toFixed(2)}`}
                                        readOnly
                                        className="readonly-input highlight-amount"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            {editId ? (
                                <button
                                    type="button"
                                    className="cancel-btn"
                                    onClick={handleCancelEdit}
                                >
                                    Cancel Edit
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="reset-draft-btn"
                                    onClick={handleReset}
                                >
                                    Reset / New Form
                                </button>
                            )}

                            <button
                                type="submit"
                                className="save-btn"
                                disabled={saving}
                            >
                                {saving
                                    ? "Saving..."
                                    : editId
                                        ? "Update Vehicle Entry"
                                        : "Final Submit"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>

        </div>
    );
};

export default Vehicle;
