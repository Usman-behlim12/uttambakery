import React, { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import "../css/product.css";
import { authFetch } from "../utils/auth";
import { matchesSearchQuery, normalizeFilterText } from "../utils/filters";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";

const PRODUCT_API_URL = "http://localhost:8081/api/products";
const BAKERY_API_URL = "http://localhost:8081/api/bakery";

const Product = () => {
    const [products, setProducts] = useState([]);
    const [bakeries, setBakeries] = useState([]);

    const [formData, setFormData] = useState({
        name: "",
        weightofbox: "",
        bakeryId: ""
    });

    const [editId, setEditId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [formModalOpen, setFormModalOpen] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [bakeryFilter, setBakeryFilter] = useState("");
    const [weightFilter, setWeightFilter] = useState("");

    const bakeryOptions = useMemo(() => {
        const seen = new Map();
        for (const b of bakeries) {
            if (!b?.id) continue;
            seen.set(String(b.id), {
                value: String(b.id),
                label: b.bakeryName || `Bakery #${b.id}`
            });
        }
        for (const p of products) {
            const bId = p.bakery?.id ?? p.bakeryId;
            const bName = p.bakery?.bakeryName;
            if (bId && !seen.has(String(bId))) {
                seen.set(String(bId), {
                    value: String(bId),
                    label: bName || `Bakery #${bId}`
                });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [bakeries, products]);

    const weightOptions = useMemo(() => {
        const seen = new Map();
        for (const p of products) {
            const weight = (p.weightofbox || "").toString().trim();
            if (!weight) continue;
            const key = normalizeFilterText(weight);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: weight });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [products]);

    const filteredProducts = useMemo(
        () =>
            products.filter((product) => {
                const prodBakeryId = String(
                    product.bakery?.id ?? product.bakeryId ?? ""
                );
                if (bakeryFilter && prodBakeryId !== bakeryFilter) {
                    return false;
                }
                if (
                    weightFilter &&
                    normalizeFilterText(product.weightofbox) !== weightFilter
                ) {
                    return false;
                }
                return matchesSearchQuery(searchQuery, [
                    product.id,
                    product.name,
                    product.weightofbox,
                    product.bakery?.bakeryName
                ]);
            }),
        [products, bakeryFilter, weightFilter, searchQuery]
    );

    const hasActiveFilters = Boolean(
        searchQuery.trim() || bakeryFilter || weightFilter
    );
    const clearFilters = () => {
        setSearchQuery("");
        setBakeryFilter("");
        setWeightFilter("");
    };

    // GET ALL PRODUCTS
    const fetchProducts = async () => {
        try {
            setLoading(true);
            const response = await authFetch(`${PRODUCT_API_URL}/showAll`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Failed to fetch products");
            }

            setProducts(result.data || []);
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // GET ALL BAKERIES (For Dropdown)
    const fetchBakeries = async () => {
        try {
            const response = await authFetch(`${BAKERY_API_URL}/showAll`);
            const result = await response.json();

            if (response.ok) {
                setBakeries(result.data || []);
            }
        } catch (error) {
            console.error("Failed to fetch bakeries:", error);
        }
    };

    // INPUT CHANGE
    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    // CREATE OR UPDATE PRODUCT
    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const url = editId
                ? `${PRODUCT_API_URL}/update/${editId}`
                : `${PRODUCT_API_URL}/create`;

            const method = editId ? "PUT" : "POST";

            // Backend ProductEntity ke structure ke according payload
            const payload = {
                name: formData.name,
                weightofbox: formData.weightofbox,
                bakery: {
                    id: Number(formData.bakeryId)
                }
            };

            const response = await authFetch(url, {
                method: method,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Something went wrong");
            }

            alert(result.message);
            resetForm();
            setFormModalOpen(false);
            fetchProducts();
        } catch (error) {
            alert(error.message);
        }
    };

    // GET PRODUCT BY ID FOR EDIT
    const handleEdit = async (id) => {
        try {
            const response = await authFetch(`${PRODUCT_API_URL}/${id}`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Product not found");
            }

            const prod = result.data;

            setFormData({
                name: prod.name || "",
                weightofbox: prod.weightofbox || "",
                bakeryId: prod.bakery ? prod.bakery.id : ""
            });

            setEditId(id);
            setFormModalOpen(true);
        } catch (error) {
            alert(error.message);
        }
    };

    // DELETE PRODUCT
    const handleDelete = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this product?"
        );

        if (!confirmDelete) return;

        try {
            const response = await authFetch(`${PRODUCT_API_URL}/delete/${id}`, {
                method: "DELETE"
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            alert(result.message);
            fetchProducts();
        } catch (error) {
            alert(error.message);
        }
    };

    // RESET FORM
    const resetForm = () => {
        setFormData({
            name: "",
            weightofbox: "",
            bakeryId: ""
        });
        setEditId(null);
    };

    const handleOpenFormModal = () => {
        resetForm();
        setFormModalOpen(true);
    };

    const handleCloseFormModal = () => {
        resetForm();
        setFormModalOpen(false);
    };

    // LOAD DATA ON PAGE OPEN
    useEffect(() => {
        fetchProducts();
        fetchBakeries();
    }, []);

    return (
        <div className="product-container">
            <div className="product-header">
                <div>
                    <h2>Product Management</h2>
                    <p>Manage all your bakery products and box weights</p>
                </div>

                <div className="module-header-actions">
                    <span className="product-count">
                        Total Products: {products.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-btn module-open-form-amber"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        Add Product
                    </button>
                </div>
            </div>

            {/* FILTER BAR */}
            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search product name, weight, bakery, or ID..."
                selects={[
                    {
                        id: "bakery",
                        label: "Bakery",
                        value: bakeryFilter,
                        onChange: setBakeryFilter,
                        placeholder: "All Bakeries",
                        options: bakeryOptions
                    },
                    {
                        id: "weight",
                        label: "Box Weight",
                        value: weightFilter,
                        onChange: setWeightFilter,
                        placeholder: "All Weights",
                        options: weightOptions
                    }
                ]}
                hasActiveFilters={hasActiveFilters}
                onClear={clearFilters}
                summaryText={`Showing ${filteredProducts.length} of ${products.length} products`}
            />

            {/* PRODUCT TABLE */}
            <div className="product-table-card">
                <h3>Product List</h3>

                <div className="table-responsive">
                    <table className="product-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Product Name</th>
                                <th>Weight of Box</th>
                                <th>Bakery Name</th>
                                <th>Created At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6">Loading...</td>
                                </tr>
                            ) : filteredProducts.length === 0 ? (
                                <tr>
                                    <td colSpan="6">
                                        {products.length === 0
                                            ? "No Product Found"
                                            : "No products match your filter"}
                                    </td>
                                </tr>
                            ) : (
                                filteredProducts.map((product) => (
                                    <tr key={product.id}>
                                        <td>{product.id}</td>
                                        <td>{product.name}</td>
                                        <td>{product.weightofbox}</td>
                                        <td>
                                            {product.bakery
                                                ? product.bakery.bakeryName
                                                : `Bakery #${product.bakeryId || "N/A"}`}
                                        </td>
                                        <td>
                                            {product.createdAt
                                                ? new Date(product.createdAt).toLocaleDateString()
                                                : "-"}
                                        </td>
                                        <td>
                                            <div className="action-buttons">
                                                <button
                                                    className="edit-btn"
                                                    onClick={() => handleEdit(product.id)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="delete-btn"
                                                    onClick={() => handleDelete(product.id)}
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

            {/* POPUP PRODUCT FORM MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="product-form-title"
                className="form-modal-compact"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editId ? `Edit Product #${editId}` : "Product Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close product form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-modal-body">
                            <h1 id="product-form-title">
                                {editId ? "Update Product" : "Add New Product"}
                            </h1>

                            <div className="product-form-grid">
                                <div className="form-group">
                                    <label>Product Name</label>
                                    <input
                                        type="text"
                                        name="name"
                                        placeholder="Enter product name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        autoFocus
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Weight of Box</label>
                                    <input
                                        type="text"
                                        name="weightofbox"
                                        placeholder="e.g., 500g, 1kg, 5kg"
                                        value={formData.weightofbox}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Select Bakery</label>
                                    <select
                                        name="bakeryId"
                                        value={formData.bakeryId}
                                        onChange={handleChange}
                                        required
                                    >
                                        <option value="">-- Choose Bakery --</option>
                                        {bakeries.map((bakery) => (
                                            <option key={bakery.id} value={bakery.id}>
                                                {bakery.bakeryName} ({bakery.ownerName})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="slip-modal-actions">
                            <button
                                type="button"
                                className="cancel-btn"
                                onClick={handleCloseFormModal}
                            >
                                Cancel
                            </button>
                            <button type="submit" className="save-btn">
                                {editId ? "Update Product" : "Add Product"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>
        </div>
    );
};

export default Product;