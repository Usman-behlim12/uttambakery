import React from "react";
import { Package, X } from "lucide-react";
import ModalDialog from "./ModalDialog";

/**
 * Modal showing all individual product rows in a grouped delivery with per-row Edit/Delete.
 */
const SalesProductsModal = ({ group, onClose, onEditItem, onDeleteItem }) => {
    const items = group?.items || [];
    const primary = group?.primary;
    const client = primary?.client || {};

    return (
        <ModalDialog
            open={Boolean(group)}
            labelledBy="sales-products-title"
            className="vehicle-products-dialog"
            onClose={onClose}
        >
            {group && primary && (
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag products-modal-tag">
                            <Package size={15} />
                            Delivered Products ({items.length}{" "}
                            {items.length === 1 ? "Row" : "Rows"})
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close delivery products modal"
                            onClick={onClose}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="slip-paper">
                        <div className="products-modal-header sales-products-header">
                            <div>
                                <h1 id="sales-products-title">
                                    {client.name || "Client"} — Delivery Items
                                </h1>
                                <p>
                                    Delivered By: <strong>{primary.deliveredBy || "-"}</strong> •{" "}
                                    Phone: <strong>{client.number || "-"}</strong>
                                </p>
                            </div>
                            <span className="sales-count-badge">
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
                                        <th className="num">Total Weight</th>
                                        <th className="num">Rate</th>
                                        <th className="num">Total (₹)</th>
                                        <th>Created At</th>
                                        <th>Actions</th>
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
                                                    <strong>{m.boxes}</strong>
                                                </td>
                                                <td className="num">
                                                    {m.totalWeightKg.toFixed(2)} kg
                                                </td>
                                                <td className="num">₹{m.rate.toFixed(2)}</td>
                                                <td className="num slip-total-cell">
                                                    ₹{m.totalAmount.toFixed(2)}
                                                </td>
                                                <td>{m.formattedDate}</td>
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
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <section className="slip-summary-grid">
                            <div className="slip-summary-box">
                                <span>Total Boxes</span>
                                <strong>{group.totalBoxes} Boxes</strong>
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

export default SalesProductsModal;
