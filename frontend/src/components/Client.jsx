
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, MapPin, Phone, Plus, X } from "lucide-react";
import { authFetch } from "../utils/auth";
import "../css/Client.css";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";
import { getClientIdentityKey } from "../utils/salesSlipPdf";
import {
    buildClientMonthlyLedger,
    filterDeliveriesForClient,
    formatMonthLabel,
    getCurrentMonthKey
} from "../utils/clientLedger";
import { matchesSearchQuery, normalizeFilterText } from "../utils/filters";

const API_URL = "http://localhost:8081/api/clients";
const PRODUCT_API = "http://localhost:8081/api/products/showAll";
const DELIVERY_API = "http://localhost:8081/api/delivery/showAll";

const emptyProductRow = () => ({
    id: null,
    productId: "",
    rate: ""
});

// Safely extract array from Spring Boot API response
const getArray = (data) => {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.content)) return data.content;
    if (Array.isArray(data?.products)) return data.products;
    if (Array.isArray(data?.clients)) return data.clients;
    if (Array.isArray(data?.data)) return data.data;
    if (Array.isArray(data?.result)) return data.result;
    if (Array.isArray(data?.records)) return data.records;

    return [];
};

const Client = () => {

    const navigate = useNavigate();
    const [clients, setClients] = useState([]);
    const [products, setProducts] = useState([]);
    const [deliveries, setDeliveries] = useState([]);

    const [formData, setFormData] = useState({
        name: "",
        number: "",
        address: ""
    });

    const [productRows, setProductRows] = useState([
        emptyProductRow()
    ]);

    const [editIds, setEditIds] = useState([]);
    const [loading, setLoading] = useState(false);
    const [formModalOpen, setFormModalOpen] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [productFilter, setProductFilter] = useState("");
    const [activityFilter, setActivityFilter] = useState("");

    // ================= FETCH CLIENTS =================

    const fetchClients = async () => {
        try {
            const response = await authFetch(`${API_URL}/showAll`);

            if (!response.ok) {
                throw new Error("Failed to fetch clients");
            }

            const data = await response.json();

            const clientArray = getArray(data);

            setClients(clientArray);

        } catch (error) {
            console.error("Clients Error:", error);
            setClients([]);
            alert("Error fetching clients");
        }
    };

    // ================= FETCH PRODUCTS =================

    const fetchProducts = async () => {
        try {
            const response = await authFetch(PRODUCT_API);

            if (!response.ok) {
                throw new Error("Failed to fetch products");
            }

            const data = await response.json();

            console.log("Products API Response:", data);

            const productArray = getArray(data);

            setProducts(productArray);

            if (productArray.length === 0) {
                console.warn("No products found in API response");
            }

        } catch (error) {
            console.error("Products Error:", error);
            setProducts([]);
            alert("Error fetching products");
        }
    };

    const fetchDeliveries = async () => {
        try {
            const response = await authFetch(DELIVERY_API);
            if (!response.ok) return;
            const data = await response.json();
            setDeliveries(getArray(data));
        } catch (error) {
            console.error("Deliveries Error:", error);
        }
    };

    useEffect(() => {
        fetchClients();
        fetchProducts();
        fetchDeliveries();
    }, []);

    // ================= CLIENT INPUT =================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // ================= PRODUCT INPUT =================

    const handleProductChange = (index, field, value) => {

        setProductRows(prev =>
            prev.map((row, i) =>
                i === index
                    ? { ...row, [field]: value }
                    : row
            )
        );
    };

    // ================= ADD PRODUCT ROW =================

    const addProductRow = () => {
        setProductRows(prev => [
            ...prev,
            emptyProductRow()
        ]);
    };

    // ================= REMOVE PRODUCT ROW =================

    const removeProductRow = (index) => {

        if (productRows.length === 1) {
            alert("At least one product is required");
            return;
        }

        setProductRows(prev =>
            prev.filter((_, i) => i !== index)
        );
    };

    // ================= CREATE / UPDATE =================

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (products.length === 0) {
            alert("No products available. Please check Products API.");
            return;
        }

        if (!formData.name.trim() ||
            !formData.number.trim() ||
            !formData.address.trim()) {

            alert("Please fill all client details");
            return;
        }

        if (productRows.some(row =>
            !row.productId || !String(row.rate).trim()
        )) {
            alert("Please select product and enter rate for every row");
            return;
        }

        const selectedProducts = productRows.map(row => ({
            ...row,
            productId: Number(row.productId)
        }));

        // Prevent duplicate products
        const productIds = selectedProducts.map(row => row.productId);

        if (new Set(productIds).size !== productIds.length) {
            alert("Same product cannot be added twice");
            return;
        }

        setLoading(true);

        try {

            // Save each product with client details
            for (const row of selectedProducts) {

                const payload = {
                    name: formData.name.trim(),
                    number: formData.number.trim(),
                    address: formData.address.trim(),
                    rate: String(row.rate),
                    product: {
                        id: row.productId
                    }
                };

                const url = row.id
                    ? `${API_URL}/update/${row.id}`
                    : `${API_URL}/create`;

                const method = row.id ? "PUT" : "POST";

                const response = await authFetch(url, {
                    method,
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(errorText || "Client save failed");
                }
            }

            // Delete removed product rows during editing
            const currentIds = selectedProducts
                .map(row => row.id)
                .filter(id => id !== null && id !== undefined);

            for (const oldId of editIds) {

                if (!currentIds.includes(oldId)) {

                    const response = await authFetch(
                        `${API_URL}/delete/${oldId}`,
                        {
                            method: "DELETE"
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Removed product row deletion failed");
                    }
                }
            }

            alert(
                editIds.length
                    ? "Client Updated Successfully"
                    : "Client Created Successfully"
            );

            resetForm();
            setFormModalOpen(false);
            await fetchClients();

        } catch (error) {

            console.error("Save Error:", error);
            alert(error.message || "Something went wrong while saving");

            await fetchClients();

        } finally {
            setLoading(false);
        }
    };

    // ================= EDIT CLIENT GROUP =================

    const handleEdit = (clientGroup) => {

        if (!Array.isArray(clientGroup) || clientGroup.length === 0) {
            return;
        }

        const first = clientGroup[0];

        setFormData({
            name: first.name || "",
            number: first.number || "",
            address: first.address || ""
        });

        setProductRows(
            clientGroup.map(client => ({
                id: client.id,
                productId: String(
                    client.product?.id ??
                    client.productId ??
                    ""
                ),
                rate: String(client.rate ?? "")
            }))
        );

        setEditIds(clientGroup.map(client => client.id));
        setFormModalOpen(true);
    };

    // ================= DELETE CLIENT GROUP =================

    const handleDelete = async (clientGroup) => {

        const confirmDelete = window.confirm(
            "Are you sure you want to delete this client and all its products?"
        );

        if (!confirmDelete) return;

        try {

            for (const client of clientGroup) {

                const response = await authFetch(
                    `${API_URL}/delete/${client.id}`,
                    {
                        method: "DELETE"
                    }
                );

                if (!response.ok) {
                    throw new Error("Delete failed");
                }
            }

            alert("Client Deleted Successfully");

            await fetchClients();

        } catch (error) {

            console.error("Delete Error:", error);
            alert("Error deleting client");

            await fetchClients();
        }
    };

    // ================= GROUP CLIENTS =================

    const groupedClients = Object.values(
        clients.reduce((groups, client) => {

            const key = JSON.stringify([
                client.name,
                client.number,
                client.address
            ]);

            if (!groups[key]) {
                groups[key] = [];
            }

            groups[key].push(client);

            return groups;

        }, {})
    );

    // ================= RESET FORM =================

    const resetForm = () => {

        setFormData({
            name: "",
            number: "",
            address: ""
        });

        setProductRows([emptyProductRow()]);
        setEditIds([]);
    };

    const handleOpenFormModal = () => {
        resetForm();
        setFormModalOpen(true);
    };

    const handleCloseFormModal = () => {
        resetForm();
        setFormModalOpen(false);
    };

    // ================= PRODUCT NAME =================

    const getProductName = (product) => {

        if (!product) return "Unknown Product";

        return (
            product.productName ||
            product.name ||
            product.product_name ||
            product.title ||
            `Product #${product.id}`
        );
    };

    const activeMonthLabel = formatMonthLabel(getCurrentMonthKey());

    const productFilterOptions = useMemo(() => {
        const seen = new Map();
        for (const p of products) {
            const label = getProductName(p);
            const key = normalizeFilterText(label);
            if (!key || seen.has(key)) continue;
            seen.set(key, { value: key, label });
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [products]);

    const clientCardEntries = useMemo(
        () =>
            groupedClients.map((group) => {
                const client = group[0];
                const clientKey = getClientIdentityKey(client);
                const clientDeliveries = filterDeliveriesForClient(
                    deliveries,
                    group
                );
                const { currentSummary } = buildClientMonthlyLedger(
                    clientDeliveries,
                    clientKey
                );
                return { group, client, currentSummary };
            }),
        [groupedClients, deliveries]
    );

    const filteredClientCards = useMemo(
        () =>
            clientCardEntries.filter(({ group, client, currentSummary }) => {
                if (
                    productFilter &&
                    !group.some(
                        (item) =>
                            normalizeFilterText(getProductName(item.product)) ===
                            productFilter
                    )
                ) {
                    return false;
                }
                if (
                    activityFilter === "active" &&
                    currentSummary.totalBoxes <= 0
                ) {
                    return false;
                }
                if (
                    activityFilter === "inactive" &&
                    currentSummary.totalBoxes > 0
                ) {
                    return false;
                }
                const rateProductNames = group.map((item) =>
                    getProductName(item.product)
                );
                return matchesSearchQuery(searchQuery, [
                    client.id,
                    client.name,
                    client.number,
                    client.address,
                    ...rateProductNames
                ]);
            }),
        [clientCardEntries, productFilter, activityFilter, searchQuery]
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() || productFilter || activityFilter
    );
    const clearFilters = () => {
        setSearchQuery("");
        setProductFilter("");
        setActivityFilter("");
    };

    // ================= UI =================

    return (

        <div className="client-container">

            <div className="client-header">
                <div>
                    <h2>Clients Management</h2>
                    <p>
                        Click any client card to open their full monthly sales
                        page and history.
                    </p>
                </div>

                <div className="module-header-actions">
                    <span className="client-count">
                        Total Clients: {groupedClients.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-btn module-open-form-purple"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        Add Client
                    </button>
                </div>
            </div>

            {/* FILTER BAR */}

            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search client name, phone, address, or product..."
                selects={[
                    {
                        id: "product",
                        label: "Configured Product",
                        value: productFilter,
                        onChange: setProductFilter,
                        placeholder: "All Products",
                        options: productFilterOptions
                    },
                    {
                        id: "activity",
                        label: `${activeMonthLabel} Activity`,
                        value: activityFilter,
                        onChange: setActivityFilter,
                        placeholder: "All Clients",
                        options: [
                            {
                                value: "active",
                                label: "Active This Month (>0 Boxes)"
                            },
                            {
                                value: "inactive",
                                label: "No Sales This Month"
                            }
                        ]
                    }
                ]}
                hasActiveFilters={hasActiveFilters}
                onClear={clearFilters}
                summaryText={`Showing ${filteredClientCards.length} of ${groupedClients.length} clients`}
            />

            {/* CLIENT CARDS GRID */}

            <div className="client-table-card">

                <div className="client-table-header">

                    <div>
                        <h3>
                            All Clients ({filteredClientCards.length})
                        </h3>
                        <p className="client-cards-sub">
                            Showing {activeMonthLabel} live sales summary per client
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            fetchClients();
                            fetchProducts();
                            fetchDeliveries();
                        }}
                        className="client-refresh-btn"
                    >
                        Refresh
                    </button>

                </div>

                {filteredClientCards.length > 0 ? (

                    <div className="client-cards-grid">

                        {filteredClientCards.map(({ group, client, currentSummary }) => {

                            return (

                                <article
                                    key={client.id}
                                    className="client-profile-card"
                                    onClick={() =>
                                        navigate(`/admin/customers/${client.id}`)
                                    }
                                >
                                    <div className="client-card-top">
                                        <div className="client-card-avatar">
                                            {(client.name || "C")
                                                .charAt(0)
                                                .toUpperCase()}
                                        </div>
                                        <div className="client-card-title">
                                            <h4>{client.name}</h4>
                                            <span>Client #{client.id}</span>
                                        </div>
                                        <ArrowUpRight
                                            size={18}
                                            className="client-card-arrow"
                                        />
                                    </div>

                                    <div className="client-card-meta">
                                        <span>
                                            <Phone size={13} />
                                            {client.number || "-"}
                                        </span>
                                        <span>
                                            <MapPin size={13} />
                                            {client.address || "-"}
                                        </span>
                                    </div>

                                    <div className="client-card-rates">
                                        {group.map((item) => (
                                            <span
                                                key={item.id}
                                                className="client-rate-chip"
                                            >
                                                {getProductName(item.product)} • ₹
                                                {item.rate}
                                            </span>
                                        ))}
                                    </div>

                                    <div className="client-card-month-box">
                                        <div>
                                            <span>{activeMonthLabel} Boxes</span>
                                            <strong>
                                                {currentSummary.totalBoxes} Boxes
                                            </strong>
                                        </div>
                                        <div>
                                            <span>This Month Payment</span>
                                            <strong className="type-amount">
                                                ₹
                                                {currentSummary.totalAmount.toFixed(
                                                    2
                                                )}
                                            </strong>
                                        </div>
                                    </div>

                                    <div
                                        className="client-card-footer"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="action-buttons">
                                            <button
                                                type="button"
                                                onClick={() => handleEdit(group)}
                                                className="edit-btn"
                                            >
                                                Edit
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleDelete(group)
                                                }
                                                className="delete-btn"
                                            >
                                                Delete
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            className="client-open-page-btn"
                                            onClick={() =>
                                                navigate(
                                                    `/admin/customers/${client.id}`
                                                )
                                            }
                                        >
                                            Open Page
                                            <ArrowUpRight size={14} />
                                        </button>
                                    </div>
                                </article>

                            );

                        })}

                    </div>

                ) : (

                    <div className="client-empty">
                        {groupedClients.length === 0
                            ? 'No Clients Found. Click "Add Client" to create one.'
                            : "No clients match your filter."}
                    </div>

                )}

            </div>

            {/* POPUP CLIENT FORM MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="client-form-title"
                className="form-modal-dialog"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editIds.length ? "Edit Client" : "Client Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close client form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-modal-body">
                            <h1 id="client-form-title">
                                {editIds.length ? "Update Client" : "Add New Client"}
                            </h1>

                            <div className="client-fields-grid">
                                <input
                                    type="text"
                                    name="name"
                                    placeholder="Enter Client Name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    autoFocus
                                    required
                                    className="client-input"
                                />

                                <input
                                    type="text"
                                    name="number"
                                    placeholder="Enter Mobile Number"
                                    value={formData.number}
                                    onChange={handleChange}
                                    required
                                    className="client-input"
                                />
                            </div>

                            <textarea
                                name="address"
                                placeholder="Enter Address"
                                value={formData.address}
                                onChange={handleChange}
                                required
                                className="client-textarea"
                            />

                            <div className="client-products-box">
                                <div className="client-products-head">
                                    <h4>Products &amp; Rates</h4>

                                    <button
                                        type="button"
                                        onClick={addProductRow}
                                        className="client-add-row-btn"
                                    >
                                        + Add Row
                                    </button>
                                </div>

                                {productRows.map((row, index) => (
                                    <div key={index} className="client-product-row">
                                        <select
                                            value={row.productId}
                                            onChange={(e) =>
                                                handleProductChange(
                                                    index,
                                                    "productId",
                                                    e.target.value
                                                )
                                            }
                                            required
                                            className="client-select"
                                        >
                                            <option value="">Select Product</option>

                                            {products.map(product => (
                                                <option
                                                    key={product.id}
                                                    value={product.id}
                                                >
                                                    {getProductName(product)}
                                                </option>
                                            ))}
                                        </select>

                                        <input
                                            type="number"
                                            placeholder="Rate"
                                            min="0"
                                            step="0.01"
                                            value={row.rate}
                                            onChange={(e) =>
                                                handleProductChange(
                                                    index,
                                                    "rate",
                                                    e.target.value
                                                )
                                            }
                                            required
                                            className="client-input"
                                        />

                                        <button
                                            type="button"
                                            onClick={() => removeProductRow(index)}
                                            className="client-remove-btn"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                onClick={handleCloseFormModal}
                                className="client-cancel-btn"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={loading}
                                className="client-submit-btn"
                            >
                                {loading
                                    ? "Saving..."
                                    : editIds.length
                                        ? "Update Client"
                                        : "Add Client"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>

        </div>
    );
};

export default Client;
