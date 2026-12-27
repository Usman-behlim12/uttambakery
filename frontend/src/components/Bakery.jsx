
import React, { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import "../css/Bakery.css";
import { authFetch } from "../utils/auth";
import { matchesSearchQuery, normalizeFilterText } from "../utils/filters";
import ModalDialog from "./ModalDialog";
import ModuleFilterBar from "./ModuleFilterBar";

const API_URL = "http://localhost:8081/api/bakery";

const Bakery = () => {

    const [bakeries, setBakeries] = useState([]);

    const [formData, setFormData] = useState({
        bakeryName: "",
        ownerName: "",
        number: ""
    });

    const [editId, setEditId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [formModalOpen, setFormModalOpen] = useState(false);

    const [searchQuery, setSearchQuery] = useState("");
    const [ownerFilter, setOwnerFilter] = useState("");

    const ownerOptions = useMemo(() => {
        const seen = new Map();
        for (const b of bakeries) {
            const owner = (b.ownerName || "").trim();
            if (!owner) continue;
            const key = normalizeFilterText(owner);
            if (!seen.has(key)) {
                seen.set(key, { value: key, label: owner });
            }
        }
        return Array.from(seen.values()).sort((a, b) =>
            a.label.localeCompare(b.label)
        );
    }, [bakeries]);

    const filteredBakeries = useMemo(
        () =>
            bakeries.filter((bakery) => {
                if (
                    ownerFilter &&
                    normalizeFilterText(bakery.ownerName) !== ownerFilter
                ) {
                    return false;
                }
                return matchesSearchQuery(searchQuery, [
                    bakery.id,
                    bakery.bakeryName,
                    bakery.ownerName,
                    bakery.number
                ]);
            }),
        [bakeries, ownerFilter, searchQuery]
    );

    const hasActiveFilters = Boolean(searchQuery.trim() || ownerFilter);
    const clearFilters = () => {
        setSearchQuery("");
        setOwnerFilter("");
    };

    // GET ALL BAKERIES
    const fetchBakeries = async () => {
        try {
            setLoading(true);

            const response = await authFetch(`${API_URL}/showAll`);

            if (!response.ok) {
                throw new Error("Failed to fetch bakeries");
            }

            const result = await response.json();

            setBakeries(result.data || []);

        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // INPUT CHANGE
    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    // CREATE BAKERY
    const handleSubmit = async (e) => {
        e.preventDefault();

        try {

            const url = editId
                ? `${API_URL}/update/${editId}`
                : `${API_URL}/create`;

            const method = editId ? "PUT" : "POST";

            const response = await authFetch(url, {
                method: method,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Something went wrong");
            }

            alert(result.message);

            resetForm();
            setFormModalOpen(false);
            fetchBakeries();

        } catch (error) {
            alert(error.message);
        }
    };

    // GET BAKERY BY ID
    const handleEdit = async (id) => {

        try {

            const response = await authFetch(`${API_URL}/${id}`);

            const result = await response.json();

            if (!response.ok) {
                throw new Error("Bakery not found");
            }

            setFormData({
                bakeryName: result.data.bakeryName || "",
                ownerName: result.data.ownerName || "",
                number: result.data.number || ""
            });

            setEditId(id);
            setFormModalOpen(true);

        } catch (error) {
            alert(error.message);
        }
    };

    // DELETE BAKERY
    const handleDelete = async (id) => {

        const confirmDelete = window.confirm(
            "Are you sure you want to delete this bakery?"
        );

        if (!confirmDelete) return;

        try {

            const response = await authFetch(
                `${API_URL}/delete/${id}`,
                {
                    method: "DELETE"
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Delete failed");
            }

            alert(result.message);

            fetchBakeries();

        } catch (error) {
            alert(error.message);
        }
    };

    // RESET FORM
    const resetForm = () => {

        setFormData({
            bakeryName: "",
            ownerName: "",
            number: ""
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
        fetchBakeries();
    }, []);

    return (

        <div className="bakery-container">

            <div className="bakery-header">
                <div>
                    <h2>Bakery Management</h2>
                    <p>Manage all your bakery details</p>
                </div>

                <div className="module-header-actions">
                    <span className="bakery-count">
                        Total Bakeries: {bakeries.length}
                    </span>

                    <button
                        type="button"
                        className="module-open-form-btn"
                        onClick={handleOpenFormModal}
                    >
                        <Plus size={18} />
                        Add Bakery
                    </button>
                </div>
            </div>

            {/* FILTER BAR */}

            <ModuleFilterBar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search bakery name, owner name, phone, or ID..."
                selects={[
                    {
                        id: "owner",
                        label: "Owner",
                        value: ownerFilter,
                        onChange: setOwnerFilter,
                        placeholder: "All Owners",
                        options: ownerOptions
                    }
                ]}
                hasActiveFilters={hasActiveFilters}
                onClear={clearFilters}
                summaryText={`Showing ${filteredBakeries.length} of ${bakeries.length} bakeries`}
            />

            {/* BAKERY TABLE */}

            <div className="bakery-table-card">

                <h3>Bakery List</h3>

                <div className="table-responsive">

                    <table className="bakery-table">

                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Bakery Name</th>
                                <th>Owner Name</th>
                                <th>Contact Number</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (

                                <tr>
                                    <td colSpan="5">Loading...</td>
                                </tr>

                            ) : filteredBakeries.length === 0 ? (

                                <tr>
                                    <td colSpan="5">
                                        {bakeries.length === 0
                                            ? "No Bakery Found"
                                            : "No bakeries match your filter"}
                                    </td>
                                </tr>

                            ) : (

                                filteredBakeries.map((bakery) => (

                                    <tr key={bakery.id}>

                                        <td>{bakery.id}</td>

                                        <td>{bakery.bakeryName}</td>

                                        <td>{bakery.ownerName}</td>

                                        <td>{bakery.number}</td>

                                        <td>
                                            <div className="action-buttons">

                                                <button
                                                    className="edit-btn"
                                                    onClick={() => handleEdit(bakery.id)}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="delete-btn"
                                                    onClick={() => handleDelete(bakery.id)}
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

            {/* POPUP BAKERY FORM MODAL */}
            <ModalDialog
                open={formModalOpen}
                labelledBy="bakery-form-title"
                className="form-modal-compact"
                onClose={handleCloseFormModal}
            >
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            {editId ? `Edit Bakery #${editId}` : "Bakery Form"}
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close bakery form"
                            onClick={handleCloseFormModal}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-modal-body">
                            <h1 id="bakery-form-title">
                                {editId ? "Update Bakery" : "Add New Bakery"}
                            </h1>

                            <div className="bakery-form-grid">
                                <div className="form-group">
                                    <label>Bakery Name</label>
                                    <input
                                        type="text"
                                        name="bakeryName"
                                        placeholder="Enter bakery name"
                                        value={formData.bakeryName}
                                        onChange={handleChange}
                                        autoFocus
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Owner Name</label>
                                    <input
                                        type="text"
                                        name="ownerName"
                                        placeholder="Enter owner name"
                                        value={formData.ownerName}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="form-group">
                                    <label>Contact Number</label>
                                    <input
                                        type="tel"
                                        name="number"
                                        placeholder="Enter contact number"
                                        value={formData.number}
                                        onChange={handleChange}
                                        required
                                    />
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
                                {editId ? "Update Bakery" : "Add Bakery"}
                            </button>
                        </div>
                    </form>
                </div>
            </ModalDialog>

        </div>
    );
};

export default Bakery;
