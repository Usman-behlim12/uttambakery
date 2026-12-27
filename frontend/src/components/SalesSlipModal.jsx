import React from "react";
import { Download, X } from "lucide-react";
import ModalDialog from "./ModalDialog";
import { downloadDeliverySlipPdf } from "../utils/salesSlipPdf";

/**
 * Modal invoice/slip preview showing client details and all delivered products.
 */
const SalesSlipModal = ({ group, onClose }) => {
    const items = group?.items || [];
    const primary = group?.primary;
    const client = primary?.client || {};

    return (
        <ModalDialog
            open={Boolean(group)}
            labelledBy="sales-slip-title"
            onClose={onClose}
        >
            {group && primary && (
                <div className="slip-modal-shell">
                    <div className="slip-modal-topbar">
                        <span className="slip-modal-tag">
                            Sales & Delivery Slip ({items.length}{" "}
                            {items.length === 1 ? "Product" : "Products"})
                        </span>
                        <button
                            type="button"
                            className="slip-close-icon-btn"
                            aria-label="Close delivery slip modal"
                            onClick={onClose}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="slip-paper">
                        <header className="slip-brand-header sales-slip-header">
                            <div className="slip-brand-left">
                                <div className="slip-brand-logo sales-brand-logo" aria-hidden="true">
                                    <svg
                                        width="28"
                                        height="28"
                                        viewBox="0 0 32 32"
                                        fill="none"
                                        xmlns="http://www.w3.org/2000/svg"
                                    >
                                        <path
                                            d="M9 9V17.5C9 21.366 12.134 24.5 16 24.5C19.866 24.5 23 21.366 23 17.5V9"
                                            stroke="#FFFFFF"
                                            strokeWidth="3.2"
                                            strokeLinecap="round"
                                        />
                                        <circle cx="16" cy="7" r="2.2" fill="#34D399" />
                                    </svg>
                                </div>
                                <div className="slip-brand-text">
                                    <h1 id="sales-slip-title">Uttam Bakery</h1>
                                    <p className="sales-brand-sub">
                                        Management System • Sales & Delivery Invoice
                                    </p>
                                </div>
                            </div>

                            <div className="slip-meta-badge sales-meta-badge">
                                <strong>BILL NO: #{primary.id}</strong>
                                <span>{group.formattedDate}</span>
                            </div>
                        </header>

                        <section className="slip-party-grid">
                            <div className="slip-info-item">
                                <span className="slip-info-label">Client Name</span>
                                <strong className="slip-info-value">
                                    {client.name || "-"}
                                </strong>
                            </div>
                            <div className="slip-info-item">
                                <span className="slip-info-label">Delivered By</span>
                                <strong className="slip-info-value">
                                    {primary.deliveredBy || "-"}
                                </strong>
                            </div>
                            <div className="slip-info-item">
                                <span className="slip-info-label">Phone Number</span>
                                <strong className="slip-info-value">
                                    {client.number || "-"}
                                </strong>
                            </div>
                            <div className="slip-info-item">
                                <span className="slip-info-label">Address</span>
                                <strong className="slip-info-value">
                                    {client.address || "-"}
                                </strong>
                            </div>
                        </section>

                        <div className="slip-table-wrap">
                            <table className="slip-detail-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Product</th>
                                        <th className="num">Boxes</th>
                                        <th className="num">Total Weight</th>
                                        <th className="num">Rate</th>
                                        <th className="num">Total (₹)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, idx) => {
                                        const m = item.metrics;
                                        return (
                                            <tr key={item.id}>
                                                <td>{idx + 1}</td>
                                                <td>
                                                    {m.productLabel}
                                                    {m.boxWeightLabel && m.boxWeightLabel !== "-"
                                                        ? ` (${m.boxWeightLabel})`
                                                        : ""}
                                                </td>
                                                <td className="num">{m.boxes}</td>
                                                <td className="num">
                                                    {m.totalWeightKg.toFixed(2)} kg
                                                </td>
                                                <td className="num">₹{m.rate.toFixed(2)}</td>
                                                <td className="num slip-total-cell">
                                                    ₹{m.totalAmount.toFixed(2)}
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
                                <span>Total Weight</span>
                                <strong>{group.totalWeightKg.toFixed(2)} kg</strong>
                            </div>
                            <div className="slip-summary-box slip-summary-green">
                                <span>Grand Total Amount</span>
                                <strong>₹{group.totalAmount.toFixed(2)}</strong>
                            </div>
                        </section>

                        <footer className="slip-sign-footer">
                            <div className="slip-sign-line">
                                <span>Client / Receiver Signature</span>
                            </div>
                            <div className="slip-sign-line">
                                <span>Authorized Signatory</span>
                            </div>
                        </footer>
                    </div>

                    <div className="slip-modal-actions">
                        <button
                            type="button"
                            className="cancel-btn"
                            onClick={onClose}
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            className="sales-download-btn"
                            autoFocus
                            onClick={() => downloadDeliverySlipPdf(group)}
                        >
                            <Download size={16} />
                            Download PDF
                        </button>
                    </div>
                </div>
            )}
        </ModalDialog>
    );
};

export default SalesSlipModal;
