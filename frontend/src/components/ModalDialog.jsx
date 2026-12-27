import React, { useEffect, useRef } from "react";
import "../css/ModalDialog.css";

/**
 * Accessible native top-layer modal dialog wrapper with light-dismiss fallback.
 */
const ModalDialog = ({ open, labelledBy, className = "", onClose, children }) => {
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (open && !dialog.open) {
            dialog.showModal();
        } else if (!open && dialog.open) {
            dialog.close();
        }
    }, [open]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

        let pressedOutside = false;

        const isOutside = (event) => {
            const rect = dialog.getBoundingClientRect();
            return (
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom
            );
        };

        const handlePointerDown = (event) => {
            pressedOutside = isOutside(event);
        };

        const handlePointerUp = (event) => {
            if (pressedOutside && isOutside(event) && dialog.open) {
                dialog.close();
            }
        };

        dialog.addEventListener("pointerdown", handlePointerDown);
        dialog.addEventListener("pointerup", handlePointerUp);

        return () => {
            dialog.removeEventListener("pointerdown", handlePointerDown);
            dialog.removeEventListener("pointerup", handlePointerUp);
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className={`vehicle-slip-dialog ${className}`.trim()}
            closedby="any"
            aria-labelledby={labelledBy}
            onClose={onClose}
        >
            {open ? children : null}
        </dialog>
    );
};

export default ModalDialog;
