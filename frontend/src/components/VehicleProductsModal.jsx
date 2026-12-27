import React from "react";
import { Package, X } from "lucide-react";
import ModalDialog from "./ModalDialog";

/**
 * Modal showing all individual product rows in a grouped vehicle entry with per-row Edit/Delete.
 */
const VehicleProductsModal = ({
    group,
    onClose,
    onEditItem,
    onDeleteItem,
    readOnly = false
}) => {
    const items = group?.items || [];
    const primary = group?.primary;

    return (
        <ModalDialog
            open={Boolean(group)}
            labelledBy="vehicle-products-title"
            className="vehicle-products-dialog"
            onClose={onClose}
        >
            {group && primary && (
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag products-modal-tag">
                            <Package size={15} />
                            Products Details ({items.length}{" "}
                            {items.length === 1 ? "Row" : "Rows"})
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close products modal"
                            onClick={onClose}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="slip-paper">
                        <div className="products-modal-header">
                            <div>
                                <h1 id="vehicle-products-title">
                                    {primary.driverName || "Vehicle Entry"} — Products
                                </h1>
                                <p>
                                    Owner: <strong>{primary.vehicleOwnerName || "-"}</strong> •{" "}
                                    Group ID: <strong>#{primary.id}</strong>
                                </p>
                            </div>
                            <span className="vehicle-count">
                                {items.length} {items.length === 1 ? "Product" : "Products"}
                            </span>
                        </div>

                        <div className="slip-table-wrap">
                            <table className="slip-detail-table products-breakdown-table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Product</th>
                                        <th className="num">Boxes</th>
                                        <th className="num">Stock</th>
                                        <th className="num">Total Weight</th>
                                        <th className="num">Rate</th>
                                        <th className="num">Total (₹)</th>
                                        <th>Created At</th>
                                        {!readOnly && <th>Actions</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item) => {
                                        const m = item.metrics;
                                        return (
                                            <tr key={item.id}>
                                                <td>#{item.id}</td>
                                                <td>
                                                    <strong>{m.productLabel}</strong>
                                                    {m.boxWeightLabel && m.boxWeightLabel !== "-" && (
                                                        <span className="product-weight-sub">
                                                            {" "}
                                                            ({m.boxWeightLabel})
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="num">
                                                    {item.boxs || m.boxes || "-"}
                                                </td>
                                                <td className="num">
                                                    <strong>{m.stock}</strong>
                                                </td>
                                                <td className="num">
                                                    {m.totalWeightKg.toFixed(2)} kg
                                                </td>
                                                <td className="num">₹{m.rate.toFixed(2)}</td>
                                                <td className="num slip-total-cell">
                                                    ₹{m.totalAmount.toFixed(2)}
                                                </td>
                                                <td>{m.formattedDate}</td>
                                                {!readOnly && (
                                                    <td>
                                                        <div className="action-buttons">
                                                            <button
                                                                type="button"
                                                                className="edit-btn"
                                                                onClick={() => onEditItem(item.id)}
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="delete-btn"
                                                                onClick={() => onDeleteItem(item.id)}
                                                            >
                                                                Delete
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <section className="slip-summary-grid">
                            <div className="slip-summary-box">
                                <span>Total Boxes / Stock</span>
                                <strong>{group.totalStock} Boxes</strong>
                            </div>
                            <div className="slip-summary-box slip-summary-amber">
                                <span>Combined Weight</span>
                                <strong>{group.totalWeightKg.toFixed(2)} kg</strong>
                            </div>
                            <div className="slip-summary-box slip-summary-green">
                                <span>Combined Total Amount</span>
                                <strong>₹{group.totalAmount.toFixed(2)}</strong>
                            </div>
                        </section>
                    </div>

                    <div className="slip-modal-actions">
                        <button
                            type="button"
                            className="cancel-btn"
                            autoFocus
                            onClick={onClose}
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </ModalDialog>
    );
};

export default VehicleProductsModal;
