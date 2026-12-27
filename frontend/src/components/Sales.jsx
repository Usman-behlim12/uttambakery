import React, { useEffect, useMemo, useState } from "react";
import { Eye, Plus, Printer, X } from "lucide-react";
import "../css/Vehicle.css";
import "../css/Sales.css";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";
import SalesSlipModal from "./SalesSlipModal";
import SalesProductsModal from "./SalesProductsModal";
import {
    matchesDateRange,
    matchesSearchQuery,
    normalizeFilterText
} from "../utils/filters";
import {
    groupVehicleEntries,
    parseBoxWeightInKg
} from "../utils/vehicleSlipPdf";
import {
    downloadDeliverySlipPdf,
    getClientIdentityKey,
    groupDeliveryEntries
} from "../utils/salesSlipPdf";
import {
    deductVehicleStock,
    formatVehicleDropdownLabel,
    getVehicleStockSummaryList,
    syncPermanentVehicleHistory,
    validateVehicleStockForDeduction
} from "../utils/vehicleStock";
import { authFetch } from "../utils/auth";

const DELIVERY_API_URL = "http://localhost:8081/api/delivery";
const CLIENT_API_URL = "http://localhost:8081/api/clients/showAll";
const PRODUCT_API_URL = "http://localhost:8081/api/products/showAll";
const VEHICLE_API_URL = "http://localhost:8081/api/vehicle/showAll";

const getStorageKey = (branchMode) =>
    branchMode === "chembur"
        ? "uttam_bakery_chembur_draft_v1"
        : "uttam_bakery_sales_delivery_draft_v1";

const extractArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.clients)) return payload.clients;
    if (Array.isArray(payload?.products)) return payload.products;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
};

const emptyDeliveryRow = () => ({
    boxes: "",
    productId: "",
    rate: "",
    savedId: null
});

const getInitialDraft = (storageKey) => {
    try {
        const saved = localStorage.getItem(storageKey);
        if (saved) return JSON.parse(saved);
    } catch (error) {
        console.error("Sales draft loading error:", error);
    }

    return {
        selectedClientKey: "",
        deliveredBy: "",
        deliveryRows: [emptyDeliveryRow()]
    };
};

const Sales = ({ branchMode = "sales" }) => {
    const isChembur = branchMode === "chembur";
    const storageKey = getStorageKey(branchMode);
    const initialDraft = getInitialDraft(storageKey);

    const [deliveries, setDeliveries] = useState([]);
    const [clients, setClients] = useState([]);
    const [products, setProducts] = useState([]);
    const [vehicles, setVehicles] = useState([]);

    const [selectedClientKey, setSelectedClientKey] = useState(
        initialDraft.selectedClientKey || ""
    );
    const [selectedVehicleKeys, setSelectedVehicleKeys] = useState([""]);
    const [deliveredBy, setDeliveredBy] = useState(
        initialDraft.deliveredBy || ""
    );
    const [deliveryRows, setDeliveryRows] = useState(
        initialDraft.deliveryRows?.length
            ? initialDraft.deliveryRows
            : [emptyDeliveryRow()]
    );

    const [editId, setEditId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formModalOpen, setFormModalOpen] = useState(false);
    const [slipModalIds, setSlipModalIds] = useState(null);
    const [productsModalIds, setProductsModalIds] = useState(null);

    const [searchQuery, setSearchQuery] = useState("");
    const [clientFilter, setClientFilter] = useState("");
    const [productFilter, setProductFilter] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    // Group duplicate client rows (one per client-product) into unique client options
    const groupedClients = useMemo(() => {
        const map = new Map();

        for (const client of clients) {
            const key = getClientIdentityKey(client) || String(client.id);
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    primary: client,
                    items: []
                });
            }
            map.get(key).items.push(client);
        }

        return Array.from(map.values());
    }, [clients]);

    const selectedClientGroup = useMemo(
        () => groupedClients.find((g) => g.key === selectedClientKey) || null,
        [groupedClients, selectedClientKey]
    );

    const groupedDeliveries = useMemo(
        () => groupDeliveryEntries(deliveries),
        [deliveries]
    );

    const clientFilterOptions = useMemo(
        () =>
            groupedClients
                .map((g) => ({
                    value: g.key,
                    label: g.primary?.name || `Client #${g.primary?.id}`
                }))
                .sort((a, b) => a.label.localeCompare(b.label)),
        [groupedClients]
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
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [products]);

    const filteredDeliveries = useMemo(
        () =>
            groupedDeliveries.filter((group) => {
                const client = group.primary?.client || {};
                if (
                    clientFilter &&
                    getClientIdentityKey(client) !== clientFilter
                ) {
                    return false;
                }
                if (
                    productFilter &&
                    !(group.items || []).some(
                        (item) =>
                            normalizeFilterText(
                                item?.product?.name || item?.metrics?.productLabel
                            ) === productFilter
                    )
                ) {
                    return false;
                }
                if (
                    !matchesDateRange(group.primary?.createdAt, dateFrom, dateTo)
                ) {
                    return false;
                }
                const itemKeywords = (group.items || []).map(
                    (item) =>
                        item?.product?.name || item?.metrics?.productLabel || ""
                );
                return matchesSearchQuery(searchQuery, [
                    group.primary?.id,
                    client.name,
                    client.number,
                    client.address,
                    group.primary?.deliveredBy,
                    ...itemKeywords
                ]);
            }),
        [groupedDeliveries, clientFilter, productFilter, dateFrom, dateTo, searchQuery]
    );

    const filteredTotals = useMemo(
        () =>
            filteredDeliveries.reduce(
                (acc, group) => ({
                    boxes: acc.boxes + (Number(group.totalBoxes) || 0),
                    amount: acc.amount + (Number(group.totalAmount) || 0)
                }),
                { boxes: 0, amount: 0 }
            ),
        [filteredDeliveries]
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() || clientFilter || productFilter || dateFrom || dateTo
    );
    const clearFilters = () => {
        setSearchQuery("");
        setClientFilter("");
        setProductFilter("");
        setDateFrom("");
        setDateTo("");
    };

    const groupedVehicles = useMemo(
        () => groupVehicleEntries(vehicles),
        [vehicles]
    );

    const selectedVehicleGroups = useMemo(() => {
        const seen = new Set();
        const result = [];
        for (const key of selectedVehicleKeys) {
            if (!key || seen.has(key)) continue;
            const found = groupedVehicles.find((g) => g.groupKey === key);
            if (found) {
                seen.add(key);
                result.push(found);
            }
        }
        return result;
    }, [groupedVehicles, selectedVehicleKeys]);

    const combinedVehicleStockList = useMemo(() => {
        if (selectedVehicleGroups.length <= 1) return [];
        const map = new Map();
        for (const vGroup of selectedVehicleGroups) {
            for (const item of getVehicleStockSummaryList(vGroup)) {
                const mapKey = item.productId
                    ? `id-${item.productId}`
                    : `name-${normalizeFilterText(item.productName)}`;
                if (!map.has(mapKey)) {
                    map.set(mapKey, { ...item, key: mapKey, stock: 0 });
                }
                map.get(mapKey).stock += item.stock;
            }
        }
        return Array.from(map.values());
    }, [selectedVehicleGroups]);

    const activeSlipGroup = useMemo(
        () =>
            slipModalIds
                ? groupedDeliveries.find((g) =>
                    g.items.some((item) => slipModalIds.includes(item.id))
                ) || null
                : null,
        [groupedDeliveries, slipModalIds]
    );

    const activeProductsGroup = useMemo(
        () =>
            productsModalIds
                ? groupedDeliveries.find((g) =>
                    g.items.some((item) => productsModalIds.includes(item.id))
                ) || null
                : null,
        [groupedDeliveries, productsModalIds]
    );

    // Auto-save draft when creating new delivery entries
    useEffect(() => {
        if (!editId) {
            localStorage.setItem(
                storageKey,
                JSON.stringify({
                    selectedClientKey,
                    deliveredBy,
                    deliveryRows
                })
            );
        }
    }, [selectedClientKey, deliveredBy, deliveryRows, editId, storageKey]);

    const fetchDeliveries = async () => {
        try {
            setLoading(true);
            const response = await authFetch(`${DELIVERY_API_URL}/showAll`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch deliveries");
            }

            setDeliveries(extractArray(result));
        } catch (error) {
            console.error("Fetch Deliveries Error:", error);
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    const fetchClients = async () => {
        try {
            const response = await authFetch(CLIENT_API_URL);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch clients");
            }

            setClients(extractArray(result));
        } catch (error) {
            console.error("Fetch Clients Error:", error);
        }
    };

    const fetchProducts = async () => {
        try {
            const response = await authFetch(PRODUCT_API_URL);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch products");
            }

            setProducts(extractArray(result));
        } catch (error) {
            console.error("Fetch Products Error:", error);
        }
    };

    const fetchVehicles = async () => {
        try {
            const response = await authFetch(VEHICLE_API_URL);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch vehicles");
            }

            const list = extractArray(result);
            setVehicles(list);
            syncPermanentVehicleHistory(list);
        } catch (error) {
            console.error("Fetch Vehicles Error:", error);
        }
    };

    useEffect(() => {
        fetchDeliveries();
        fetchClients();
        fetchProducts();
        fetchVehicles();
    }, []);

    // Look up a client's configured rate and matching Clients record for a product
    const getClientMatchForProduct = (clientGroup, productId) => {
        if (!clientGroup || !productId) return null;
        return (
            clientGroup.items.find(
                (c) => String(c.product?.id ?? c.productId) === String(productId)
            ) || null
        );
    };

    const handleClientChange = (newClientKey) => {
        setSelectedClientKey(newClientKey);
        const nextGroup =
            groupedClients.find((g) => g.key === newClientKey) || null;

        if (!nextGroup) return;

        // Auto-fill client-configured rates for any already-selected products
        setDeliveryRows((prev) =>
            prev.map((row) => {
                if (!row.productId) return row;
                const match = getClientMatchForProduct(nextGroup, row.productId);
                return match?.rate !== undefined && match?.rate !== null
                    ? { ...row, rate: String(match.rate) }
                    : row;
            })
        );
    };

    const handleAddVehicleSlot = () => {
        if (
            groupedVehicles.length > 0 &&
            selectedVehicleKeys.length >= groupedVehicles.length
        ) {
            alert("All available active vehicles are already added.");
            return;
        }
        setSelectedVehicleKeys((prev) => [...prev, ""]);
    };

    const handleVehicleSlotChange = (vIndex, nextKey) => {
        setSelectedVehicleKeys((prev) =>
            prev.map((k, i) => (i === vIndex ? nextKey : k))
        );
    };

    const handleRemoveVehicleSlot = (vIndex) => {
        const remaining = selectedVehicleKeys.filter((_, i) => i !== vIndex);
        setSelectedVehicleKeys(remaining.length ? remaining : [""]);
    };

    const handleAddRow = () => {
        setDeliveryRows((prev) => [...prev, emptyDeliveryRow()]);
    };

    const handleRemoveRow = async (index) => {
        const row = deliveryRows[index];

        if (row.savedId) {
            if (!window.confirm("Delete this saved delivery entry?")) return;

            try {
                const response = await authFetch(
                    `${DELIVERY_API_URL}/delete/${row.savedId}`,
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

        setDeliveryRows((prev) => {
            const updated = prev.filter((_, i) => i !== index);
            return updated.length ? updated : [emptyDeliveryRow()];
        });

        fetchDeliveries();
    };

    const handleRowChange = (index, field, value) => {
        setDeliveryRows((prev) =>
            prev.map((row, i) => {
                if (i !== index) return row;

                if (field === "productId") {
                    const match = getClientMatchForProduct(
                        selectedClientGroup,
                        value
                    );
                    return {
                        ...row,
                        productId: value,
                        rate:
                            match?.rate !== undefined && match?.rate !== null
                                ? String(match.rate)
                                : ""
                    };
                }

                return { ...row, [field]: value };
            })
        );
    };

    const getSelectedProduct = (row) =>
        products.find((p) => String(p.id) === String(row.productId));

    const getRowTotal = (row) =>
        (Number(row.boxes) || 0) * (Number(row.rate) || 0);

    const getRowWeight = (row) => {
        const product = getSelectedProduct(row);
        const weight = product ? parseBoxWeightInKg(product.weightofbox) : 0;
        return (Number(row.boxes) || 0) * weight;
    };

    const totalBoxes = deliveryRows.reduce(
        (sum, row) => sum + (Number(row.boxes) || 0),
        0
    );

    const totalWeight = deliveryRows.reduce(
        (sum, row) => sum + getRowWeight(row),
        0
    );

    const totalAmount = deliveryRows.reduce(
        (sum, row) => sum + getRowTotal(row),
        0
    );

    const clearDraftAndReset = () => {
        localStorage.removeItem(storageKey);
        setSelectedClientKey("");
        setSelectedVehicleKeys([""]);
        setDeliveredBy("");
        setDeliveryRows([emptyDeliveryRow()]);
        setEditId(null);
    };

    const getPayload = (row) => {
        const matchedClient = getClientMatchForProduct(
            selectedClientGroup,
            row.productId
        );
        const clientId =
            matchedClient?.id ?? selectedClientGroup?.primary?.id;

        return {
            client: {
                id: Number(clientId)
            },
            deliveredBy: deliveredBy.trim(),
            product: {
                id: Number(row.productId)
            },
            rate: Number(row.rate),
            boxes: parseInt(row.boxes, 10)
        };
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!selectedClientGroup) {
            alert("Please select a client");
            return;
        }

        if (!deliveredBy.trim()) {
            alert("Delivered By name is required");
            return;
        }

        if (!editId) {
            if (groupedVehicles.length === 0) {
                alert("Please first add the vehicle for to minus the stock.");
                return;
            }
            if (selectedVehicleKeys.some((key) => !key)) {
                alert(
                    "Please select a vehicle (date) for every added vehicle row or remove empty rows."
                );
                return;
            }
            if (selectedVehicleGroups.length === 0) {
                alert("Please select at least one vehicle (date) to minus the stock.");
                return;
            }
        }

        for (let i = 0; i < deliveryRows.length; i++) {
            const row = deliveryRows[i];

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

        const requestedVehicleItems = deliveryRows.map((row) => ({
            productId: row.productId,
            productName: getSelectedProduct(row)?.name || "",
            boxes: parseInt(row.boxes, 10)
        }));

        if (!editId) {
            const stockCheck = validateVehicleStockForDeduction(
                selectedVehicleGroups,
                requestedVehicleItems
            );
            if (!stockCheck.valid) {
                alert(stockCheck.message);
                return;
            }
        }

        setSaving(true);

        try {
            for (const row of deliveryRows) {
                const payload = getPayload(row);
                const url = row.savedId
                    ? `${DELIVERY_API_URL}/update/${row.savedId}`
                    : `${DELIVERY_API_URL}/create`;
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
                    throw new Error(result.message || "Delivery save failed");
                }
            }

            if (!editId && selectedVehicleGroups.length > 0) {
                await deductVehicleStock(
                    selectedVehicleGroups,
                    requestedVehicleItems
                );
            }

            alert(
                editId
                    ? "Delivery Updated Successfully"
                    : "Delivery Saved & Vehicle Stock Deducted Successfully"
            );

            clearDraftAndReset();
            setFormModalOpen(false);
            await Promise.all([fetchDeliveries(), fetchVehicles()]);
        } catch (error) {
            console.error("Save Delivery Error:", error);
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = async (id) => {
        try {
            const response = await authFetch(`${DELIVERY_API_URL}/${id}`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delivery not found");
            }

            const delivery = result.data;
            const clientKey = delivery?.client
                ? getClientIdentityKey(delivery.client)
                : "";
            const matchedGroup =
                groupedClients.find((g) => g.key === clientKey) ||
                groupedClients.find((g) =>
                    g.items.some((c) => c.id === delivery?.client?.id)
                );

            setEditId(id);
            setSelectedClientKey(matchedGroup ? matchedGroup.key : clientKey);
            setDeliveredBy(delivery.deliveredBy || "");
            setDeliveryRows([
                {
                    boxes: delivery.boxes ?? "",
                    productId: delivery.product?.id
                        ? String(delivery.product.id)
                        : "",
                    rate: delivery.rate ?? "",
                    savedId: delivery.id
                }
            ]);

            setFormModalOpen(true);
        } catch (error) {
            alert(error.message);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this delivery product entry?")) return;

        try {
            const response = await authFetch(`${DELIVERY_API_URL}/delete/${id}`, {
                method: "DELETE"
            });
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            alert("Delivery Item Deleted Successfully");
            await fetchDeliveries();
        } catch (error) {
            alert(error.message);
        }
    };

    const handleDeleteGroup = async (group) => {
        const count = group?.items?.length || 0;

        if (
            !window.confirm(
                `Delete this delivery entry (${count} ${count === 1 ? "product" : "products"})?`
            )
        ) {
            return;
        }

        try {
            for (const item of group.items) {
                const response = await authFetch(
                    `${DELIVERY_API_URL}/delete/${item.id}`,
                    { method: "DELETE" }
                );
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || "Delete failed");
                }
            }

            alert("Delivery Entry Deleted Successfully");
            await fetchDeliveries();
        } catch (error) {
            alert(error.message);
            await fetchDeliveries();
        }
    };

    const handleEditFromModal = async (id) => {
        setProductsModalIds(null);
        await handleEdit(id);
    };

    const handleCancelEdit = () => {
        const draft = getInitialDraft(storageKey);
        setEditId(null);
        setSelectedClientKey(draft.selectedClientKey || "");
        setDeliveredBy(draft.deliveredBy || "");
        setDeliveryRows(
            draft.deliveryRows?.length
                ? draft.deliveryRows
                : [emptyDeliveryRow()]
        );
        setFormModalOpen(false);
    };

    const handleOpenFormModal = () => {
        if (editId) {
            const draft = getInitialDraft(storageKey);
            setEditId(null);
            setSelectedClientKey(draft.selectedClientKey || "");
            setDeliveredBy(draft.deliveredBy || "");
            setDeliveryRows(
                draft.deliveryRows?.length
                    ? draft.deliveryRows
                    : [emptyDeliveryRow()]
            );
        }
        fetchVehicles();
        setFormModalOpen(true);
    };

    const handleCloseFormModal = () => {
        if (editId) {
            handleCancelEdit();
        } else {
            setFormModalOpen(false);
        }
    };

    const handleReset = () => {
        if (window.confirm("Clear current delivery form?")) {
            clearDraftAndReset();
        }
    };

    return (
        <div className="sales-container">
            <div className="sales-header">
                <div>
                    <h2>
                        {isChembur
                            ? "Chembur Branch Management"
                            : "Sales & Delivery Management"}
                    </h2>
                    <p>
                        {isChembur
                            ? "Manage Chembur branch deliveries, slips, and customer orders."
                            : "Create client deliveries, auto-apply client rates, and generate delivery slips."}
                    </p>
                </div>

                <div className="module-header-actions">
                    <span className="sales-count">
                        Total Deliveries: {groupedDeliveries.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-btn module-open-form-emerald"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        {isChembur ? "Add Chembur Delivery" : "Add Delivery"}
                    </button>
                </div>
            </div>

            {/* FILTER BAR */}
            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search client, phone, delivered by, product, or bill ID..."
                selects={[
                    {
                        id: "client",
                        label: "Client",
                        value: clientFilter,
                        onChange: setClientFilter,
                        placeholder: "All Clients",
                        options: clientFilterOptions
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
                summaryText={`${filteredDeliveries.length}/${groupedDeliveries.length} Slips • ${filteredTotals.boxes} Boxes • ₹${filteredTotals.amount.toFixed(2)}`}
            />

            {/* DELIVERIES TABLE */}
            <div className="vehicle-table-card">
                <div className="table-heading">
                    <h3>Sales & Delivery List</h3>

                    <button
                        type="button"
                        className="refresh-btn"
                        onClick={fetchDeliveries}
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
                                <th>Client Name</th>
                                <th>Phone</th>
                                <th>Address</th>
                                <th>Delivered By</th>
                                <th>Total Boxes</th>
                                <th>Products</th>
                                <th>Total Weight</th>
                                <th>Total Amount (₹)</th>
                                <th>Created At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="12">Loading...</td>
                                </tr>
                            ) : filteredDeliveries.length === 0 ? (
                                <tr>
                                    <td colSpan="12">
                                        {groupedDeliveries.length === 0
                                            ? "No Sales / Delivery Entries Found"
                                            : "No deliveries match your filter"}
                                    </td>
                                </tr>
                            ) : (
                                filteredDeliveries.map((group) => {
                                    const { primary, items } = group;
                                    const client = primary.client || {};
                                    const itemIds = items.map((item) => item.id);

                                    return (
                                        <tr key={group.groupKey}>
                                            <td>
                                                <div className="slip-row-icons">
                                                    <button
                                                        type="button"
                                                        className="icon-action-btn view-slip-btn"
                                                        title="View Delivery Slip"
                                                        aria-label={`View delivery slip ${primary.id}`}
                                                        onClick={() =>
                                                            setSlipModalIds(itemIds)
                                                        }
                                                    >
                                                        <Eye size={16} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="icon-action-btn print-slip-btn"
                                                        title="Download PDF Slip"
                                                        aria-label={`Download PDF delivery slip ${primary.id}`}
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

                                            <td>{primary.id}</td>
                                            <td>{client.name || "-"}</td>
                                            <td>{client.number || "-"}</td>
                                            <td>{client.address || "-"}</td>
                                            <td>{primary.deliveredBy || "-"}</td>
                                            <td>
                                                <strong>{group.totalBoxes}</strong>
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="show-products-btn"
                                                    title="Show delivered products"
                                                    aria-label={`Show ${items.length} delivered products for entry ${primary.id}`}
                                                    onClick={() =>
                                                        setProductsModalIds(itemIds)
                                                    }
                                                >
                                                    <Eye size={15} />
                                                    <span>Show ({items.length})</span>
                                                </button>
                                            </td>
                                            <td>
                                                {group.totalWeightKg.toFixed(2)} kg
                                            </td>
                                            <td>
                                                <strong>
                                                    ₹{group.totalAmount.toFixed(2)}
                                                </strong>
                                            </td>
                                            <td>{group.formattedDate}</td>
                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        type="button"
                                                        className="delete-btn"
                                                        onClick={() =>
                                                            handleDeleteGroup(group)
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

            <SalesSlipModal
                group={activeSlipGroup}
                onClose={() => setSlipModalIds(null)}
            />

            <SalesProductsModal
                group={activeProductsGroup}
                onClose={() => setProductsModalIds(null)}
                onEditItem={handleEditFromModal}
                onDeleteItem={handleDelete}
            />

            {/* POPUP SALES DELIVERY FORM MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="sales-form-title"
                className="form-modal-dialog"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editId
                                ? `Edit Delivery #${editId}`
                                : isChembur
                                    ? "Chembur Delivery Form"
                                    : "Sales Delivery Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close delivery form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-modal-body">
                            <div className="form-card-top">
                                <h1 id="sales-form-title">
                                    {editId
                                        ? "Update Delivery Entry"
                                        : isChembur
                                            ? "Add Chembur Delivery"
                                            : "Add Sales Delivery"}
                                </h1>

                                {!editId && (
                                    <span className="sales-draft-tag">
                                        ● Draft Auto-Saved
                                    </span>
                                )}
                            </div>

                            <div className="sales-single-grid">
                                <div className="form-group">
                                    <label htmlFor="sales-client-select">Client *</label>
                                    <select
                                        id="sales-client-select"
                                        value={selectedClientKey}
                                        onChange={(e) => handleClientChange(e.target.value)}
                                        autoFocus
                                        required
                                    >
                                        <option value="">-- Select Client --</option>
                                        {groupedClients.map((group) => (
                                            <option key={group.key} value={group.key}>
                                                {group.primary.name}
                                                {group.primary.number
                                                    ? ` (${group.primary.number})`
                                                    : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="sales-delivered-by">Delivered By *</label>
                                    <input
                                        id="sales-delivered-by"
                                        type="text"
                                        placeholder="Enter delivery person / driver name"
                                        value={deliveredBy}
                                        onChange={(e) => setDeliveredBy(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            {!editId && (
                                <div className="sales-vehicles-section">
                                    <div className="sales-vehicles-header">
                                        <div>
                                            <h4>Vehicles (Date) *</h4>
                                            <p>
                                                Select gaadi for stock deduction; click Add Vehicle if goods are from multiple gaadis.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            className="sales-add-vehicle-btn"
                                            onClick={handleAddVehicleSlot}
                                            disabled={groupedVehicles.length === 0}
                                        >
                                            + Add Vehicle
                                        </button>
                                    </div>

                                    {groupedVehicles.length === 0 ? (
                                        <div className="vehicle-required-alert" role="alert">
                                            Please first add the vehicle for to minus the stock.
                                        </div>
                                    ) : (
                                        <div className="sales-vehicle-slots">
                                            {selectedVehicleKeys.map((vKey, vIndex) => {
                                                const otherSelected = new Set(
                                                    selectedVehicleKeys.filter(
                                                        (k, i) => k && i !== vIndex
                                                    )
                                                );

                                                return (
                                                    <div
                                                        className="sales-vehicle-slot-row"
                                                        key={`vehicle-slot-${vIndex}`}
                                                    >
                                                        <div className="form-group">
                                                            <label
                                                                htmlFor={`sales-vehicle-select-${vIndex}`}
                                                            >
                                                                {selectedVehicleKeys.length > 1
                                                                    ? `Vehicle ${vIndex + 1} (Date) *`
                                                                    : "Vehicle (Date) *"}
                                                            </label>
                                                            <select
                                                                id={`sales-vehicle-select-${vIndex}`}
                                                                value={vKey}
                                                                onChange={(e) =>
                                                                    handleVehicleSlotChange(
                                                                        vIndex,
                                                                        e.target.value
                                                                    )
                                                                }
                                                                required
                                                            >
                                                                <option value="">
                                                                    -- Select Vehicle (Date) --
                                                                </option>
                                                                {groupedVehicles.map((vGroup) => {
                                                                    const takenElsewhere =
                                                                        otherSelected.has(
                                                                            vGroup.groupKey
                                                                        );
                                                                    return (
                                                                        <option
                                                                            key={vGroup.groupKey}
                                                                            value={vGroup.groupKey}
                                                                            disabled={takenElsewhere}
                                                                        >
                                                                            {formatVehicleDropdownLabel(
                                                                                vGroup
                                                                            )}
                                                                            {takenElsewhere
                                                                                ? " (Already Selected)"
                                                                                : ""}
                                                                        </option>
                                                                    );
                                                                })}
                                                            </select>
                                                        </div>

                                                        {selectedVehicleKeys.length > 1 && (
                                                            <button
                                                                type="button"
                                                                className="remove-row-btn"
                                                                aria-label={`Remove vehicle ${vIndex + 1}`}
                                                                onClick={() =>
                                                                    handleRemoveVehicleSlot(vIndex)
                                                                }
                                                            >
                                                                ✕
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {!editId && selectedVehicleGroups.length > 0 && (
                                <div className="vehicle-stock-preview">
                                    {selectedVehicleGroups.map((vGroup, idx) => {
                                        const stockList = getVehicleStockSummaryList(vGroup);
                                        return (
                                            <div
                                                key={vGroup.groupKey}
                                                className="vehicle-stock-group-block"
                                            >
                                                <span className="vehicle-stock-preview-title">
                                                    {selectedVehicleGroups.length > 1
                                                        ? `Vehicle ${idx + 1} Stock (${vGroup.primary.driverName} — ${vGroup.formattedDate}):`
                                                        : `Selected Vehicle Stock (${vGroup.primary.driverName} — ${vGroup.formattedDate}):`}
                                                </span>
                                                <div className="vehicle-stock-chips">
                                                    {stockList.map((item) => (
                                                        <span
                                                            key={`${vGroup.groupKey}-${item.key}`}
                                                            className="vehicle-stock-chip"
                                                        >
                                                            {item.productName}:{" "}
                                                            <strong>{item.stock} boxes</strong>
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {combinedVehicleStockList.length > 0 && (
                                        <div className="vehicle-stock-group-block">
                                            <span className="vehicle-stock-preview-title">
                                                Combined Total Stock (Auto Minus: Vehicle 1 →{" "}
                                                {selectedVehicleGroups
                                                    .map((_, i) => `Vehicle ${i + 1}`)
                                                    .slice(1)
                                                    .join(" → ")}
                                                ):
                                            </span>
                                            <div className="vehicle-stock-chips">
                                                {combinedVehicleStockList.map((item) => (
                                                    <span
                                                        key={`combined-${item.key}`}
                                                        className="vehicle-stock-chip"
                                                    >
                                                        {item.productName}:{" "}
                                                        <strong>{item.stock} boxes</strong>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {selectedClientGroup && (
                                <div className="client-preview-strip">
                                    <div>
                                        <span>Client</span>
                                        <strong>{selectedClientGroup.primary.name}</strong>
                                    </div>
                                    <div>
                                        <span>Phone</span>
                                        <strong>
                                            {selectedClientGroup.primary.number || "-"}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Address</span>
                                        <strong>
                                            {selectedClientGroup.primary.address || "-"}
                                        </strong>
                                    </div>
                                </div>
                            )}

                            {/* DYNAMIC PRODUCT ROWS */}
                            <div className="sales-lines-section">
                                <div className="sales-lines-header">
                                    <h4>Products &amp; Boxes</h4>

                                    <button
                                        type="button"
                                        className="sales-add-btn"
                                        onClick={handleAddRow}
                                    >
                                        + Add Product
                                    </button>
                                </div>

                                {deliveryRows.map((row, index) => (
                                    <div className="sales-dynamic-row" key={index}>
                                        <div className="form-group">
                                            <label>Product *</label>
                                            <select
                                                value={row.productId}
                                                onChange={(e) =>
                                                    handleRowChange(
                                                        index,
                                                        "productId",
                                                        e.target.value
                                                    )
                                                }
                                                required
                                            >
                                                <option value="">-- Select Product --</option>
                                                {products.map((product) => (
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
                                            <label>Boxes *</label>
                                            <input
                                                type="number"
                                                min="1"
                                                step="1"
                                                placeholder="Enter boxes"
                                                value={row.boxes}
                                                onChange={(e) =>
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
                                            <label>Rate (₹ per box) *</label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0.01"
                                                placeholder="Enter rate"
                                                value={row.rate}
                                                onChange={(e) =>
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

                                        {deliveryRows.length > 1 && (
                                            <button
                                                type="button"
                                                className="remove-row-btn"
                                                aria-label={`Remove product row ${index + 1}`}
                                                onClick={() => handleRemoveRow(index)}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* SUMMARY TOTALS */}
                            <div className="auto-calc-grid">
                                <div className="calc-box">
                                    <span className="calc-label">Total Boxes</span>
                                    <input
                                        type="number"
                                        value={totalBoxes}
                                        readOnly
                                        className="readonly-input"
                                    />
                                </div>

                                <div className="calc-box">
                                    <span className="calc-label">Total Weight (kg)</span>
                                    <input
                                        type="text"
                                        value={`${totalWeight.toFixed(2)} kg`}
                                        readOnly
                                        className="readonly-input"
                                    />
                                </div>

                                <div className="calc-box">
                                    <span className="calc-label">Grand Total Amount</span>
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
                                className="sales-save-btn"
                                disabled={saving}
                            >
                                {saving
                                    ? "Saving..."
                                    : editId
                                        ? "Update Delivery"
                                        : "Save Delivery"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>
        </div>
    );
};

export default Sales;
