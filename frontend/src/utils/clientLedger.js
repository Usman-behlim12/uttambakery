import { jsPDF } from "jspdf";
import {
    getClientIdentityKey,
    getDeliveryMetrics,
    groupDeliveryEntries
} from "./salesSlipPdf";

const ARCHIVE_STORAGE_KEY = "uttam_bakery_client_monthly_archive_v1";

/**
 * Return YYYY-MM month key in local time for the given Date.
 */
export const getCurrentMonthKey = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
};

/**
 * Extract local YYYY-MM month key from a delivery timestamp (ISO string or LocalDateTime array).
 */
export const getMonthKeyFromDate = (dateValue) => {
    if (!dateValue) return "unknown";
    if (Array.isArray(dateValue) && dateValue.length >= 2) {
        const year = Number(dateValue[0]);
        const month = String(Number(dateValue[1])).padStart(2, "0");
        if (!Number.isNaN(year)) return `${year}-${month}`;
    }
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return "unknown";
    return getCurrentMonthKey(parsed);
};

/**
 * Convert YYYY-MM into a readable month label (e.g. "December 2026").
 */
export const formatMonthLabel = (monthKey) => {
    if (!monthKey || monthKey === "unknown") return "Unknown Month";
    const [yearStr, monthStr] = monthKey.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    if (Number.isNaN(year) || Number.isNaN(monthIndex)) return monthKey;

    return new Date(year, monthIndex, 1).toLocaleString("en-IN", {
        month: "long",
        year: "numeric"
    });
};

/**
 * Filter all deliveries belonging to a grouped client (by ID or identity).
 */
export const filterDeliveriesForClient = (deliveries = [], clientGroup = []) => {
    if (!Array.isArray(deliveries) || !Array.isArray(clientGroup) || clientGroup.length === 0) {
        return [];
    }

    const clientIds = new Set(
        clientGroup.map((c) => Number(c.id)).filter((id) => !Number.isNaN(id))
    );
    const identityKey = getClientIdentityKey(clientGroup[0]);

    return deliveries.filter((delivery) => {
        const dClientId = Number(delivery?.client?.id);
        if (!Number.isNaN(dClientId) && clientIds.has(dClientId)) {
            return true;
        }
        if (identityKey && delivery?.client) {
            return getClientIdentityKey(delivery.client) === identityKey;
        }
        return false;
    });
};

/**
 * Summarize boxes, weight, payments, product-type breakdown, and grouped slips for a delivery list.
 * When allProducts is provided, every product type from the catalog is included (defaulting to 0).
 */
export const summarizeMonthDeliveries = (items = [], allProducts = []) => {
    const list = Array.isArray(items) ? items : [];
    const groupedDeliveries = groupDeliveryEntries(list);

    let totalBoxes = 0;
    let totalWeightKg = 0;
    let totalAmount = 0;

    const productMap = new Map();

    // Seed every product from /api/products/showAll so all product types appear
    if (Array.isArray(allProducts)) {
        for (const prod of allProducts) {
            if (!prod) continue;
            const prodName =
                prod.name ||
                prod.productName ||
                (prod.id ? `Product #${prod.id}` : "-");
            const productKey = prod.id
                ? `id-${prod.id}`
                : `name-${prodName.toLowerCase()}`;

            if (!productMap.has(productKey)) {
                productMap.set(productKey, {
                    productKey,
                    productId: prod.id ?? null,
                    productName: prodName,
                    boxWeightLabel: prod.weightofbox || "-",
                    boxes: 0,
                    totalWeightKg: 0,
                    totalAmount: 0
                });
            }
        }
    }

    for (const item of list) {
        const m = getDeliveryMetrics(item);
        totalBoxes += m.boxes;
        totalWeightKg += m.totalWeightKg;
        totalAmount += m.totalAmount;

        const productKey = item?.product?.id
            ? `id-${item.product.id}`
            : `name-${m.productLabel.toLowerCase()}`;

        if (!productMap.has(productKey)) {
            productMap.set(productKey, {
                productKey,
                productId: item?.product?.id ?? null,
                productName: m.productLabel,
                boxWeightLabel: m.boxWeightLabel,
                boxes: 0,
                totalWeightKg: 0,
                totalAmount: 0
            });
        }

        const bucket = productMap.get(productKey);
        bucket.boxes += m.boxes;
        bucket.totalWeightKg += m.totalWeightKg;
        bucket.totalAmount += m.totalAmount;
    }

    const productBreakdown = Array.from(productMap.values())
        .map((p) => ({
            ...p,
            avgRate: p.boxes > 0 ? p.totalAmount / p.boxes : 0
        }))
        .sort((a, b) => {
            if (b.totalAmount !== a.totalAmount) {
                return b.totalAmount - a.totalAmount;
            }
            return a.productName.localeCompare(b.productName);
        });

    return {
        deliveryCount: groupedDeliveries.length,
        itemCount: list.length,
        totalBoxes,
        totalWeightKg,
        totalAmount,
        productBreakdown,
        groupedDeliveries
    };
};

/**
 * Sync closed past months into localStorage so monthly snapshots remain stored.
 */
const syncMonthlyArchiveStorage = (clientKey, closedMonths) => {
    if (!clientKey) return;
    try {
        const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
        const allArchives = raw ? JSON.parse(raw) : {};
        allArchives[clientKey] = closedMonths.map((m) => ({
            monthKey: m.monthKey,
            monthLabel: m.monthLabel,
            deliveryCount: m.deliveryCount,
            itemCount: m.itemCount,
            totalBoxes: m.totalBoxes,
            totalWeightKg: m.totalWeightKg,
            totalAmount: m.totalAmount,
            productBreakdown: m.productBreakdown,
            archivedAt: new Date().toISOString()
        }));
        localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(allArchives));
    } catch (error) {
        console.error("Failed to sync monthly archive:", error);
    }
};

/**
 * Build live current-month stats (auto-resets each month) and archived past-month records.
 */
export const buildClientMonthlyLedger = (
    clientDeliveries = [],
    clientKey = "",
    allProducts = [],
    referenceDate = new Date()
) => {
    const currentMonthKey = getCurrentMonthKey(referenceDate);
    const currentMonthLabel = formatMonthLabel(currentMonthKey);

    const monthBuckets = new Map();

    for (const delivery of clientDeliveries) {
        const key = getMonthKeyFromDate(delivery?.createdAt);
        if (!monthBuckets.has(key)) {
            monthBuckets.set(key, []);
        }
        monthBuckets.get(key).push(delivery);
    }

    const currentItems = monthBuckets.get(currentMonthKey) || [];
    const currentSummary = {
        monthKey: currentMonthKey,
        monthLabel: currentMonthLabel,
        ...summarizeMonthDeliveries(currentItems, allProducts)
    };

    const pastMonths = Array.from(monthBuckets.entries())
        .filter(([monthKey]) => monthKey !== currentMonthKey)
        .sort(([keyA], [keyB]) => keyB.localeCompare(keyA))
        .map(([monthKey, items]) => ({
            monthKey,
            monthLabel: formatMonthLabel(monthKey),
            ...summarizeMonthDeliveries(items, allProducts)
        }));

    if (clientKey && pastMonths.length > 0) {
        syncMonthlyArchiveStorage(clientKey, pastMonths);
    }

    return {
        currentMonthKey,
        currentMonthLabel,
        currentSummary,
        pastMonths
    };
};

/**
 * Generate and download an Uttam Bakery branded PDF statement for a client's month.
 */
export const downloadClientMonthlyStatementPdf = (clientPrimary, monthSummary) => {
    if (!clientPrimary || !monthSummary) return;

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;

    // Header band
    doc.setFillColor(245, 243, 255);
    doc.roundedRect(margin - 3, 12, contentWidth + 6, 32, 4, 4, "F");
    doc.setFillColor(124, 58, 237);
    doc.rect(margin - 3, 42.5, contentWidth + 6, 1.2, "F");

    // Brand logo badge
    doc.setFillColor(30, 64, 175);
    doc.roundedRect(margin + 2, 17, 15, 15, 3, 3, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("U", margin + 9.5, 27.5, { align: "center" });

    doc.setTextColor(23, 37, 84);
    doc.setFontSize(16);
    doc.text("UTTAM BAKERY", margin + 21, 24);

    doc.setTextColor(109, 40, 217);
    doc.setFontSize(8.5);
    doc.text("CLIENT MONTHLY SALES STATEMENT", margin + 21, 30);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Billing Month: ${monthSummary.monthLabel}`, margin + 21, 35.5);

    // Client summary box
    let y = 50;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 24, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("CLIENT DETAILS", margin + 4, y + 6.5);

    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(String(clientPrimary.name || "-"), margin + 4, y + 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
        `Phone: ${clientPrimary.number || "-"}   |   Address: ${clientPrimary.address || "-"}`,
        margin + 4,
        y + 19.5,
        { maxWidth: contentWidth - 8 }
    );

    // KPI summary row
    y += 30;
    const boxW = (contentWidth - 8) / 3;
    const kpis = [
        {
            label: "DELIVERIES",
            value: `${monthSummary.deliveryCount} Slips`
        },
        {
            label: "TOTAL BOXES",
            value: `${monthSummary.totalBoxes} Boxes (${monthSummary.totalWeightKg.toFixed(2)} kg)`
        },
        {
            label: "TOTAL PAYMENT",
            value: `Rs. ${monthSummary.totalAmount.toFixed(2)}`
        }
    ];

    kpis.forEach((kpi, idx) => {
        const bx = margin + idx * (boxW + 4);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, y, boxW, 17, 2, 2, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(kpi.label, bx + 4, y + 6);
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text(kpi.value, bx + 4, y + 13, { maxWidth: boxW - 6 });
    });

    // Product Type Breakdown Table
    y += 24;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(23, 37, 84);
    doc.text("Product-Wise Sales Breakdown", margin, y);
    y += 4;

    const pWidths = [74, 28, 34, 44];
    const pHeaders = ["Product Type", "Boxes", "Total Weight", "Total Payment (Rs.)"];

    doc.setFillColor(23, 37, 84);
    doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8.5);

    let x = margin;
    pHeaders.forEach((h, idx) => {
        const align = idx === 0 ? "left" : "right";
        const tx = idx === 0 ? x + 3 : x + pWidths[idx] - 3;
        doc.text(h, tx, y + 6, { align });
        x += pWidths[idx];
    });
    y += 9;

    monthSummary.productBreakdown.forEach((prod, idx) => {
        if (y > pageHeight - 35) {
            doc.addPage();
            y = 20;
        }
        doc.setFillColor(idx % 2 === 0 ? 255 : 248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentWidth, 10, "FD");

        const vals = [
            prod.productName,
            String(prod.boxes),
            `${prod.totalWeightKg.toFixed(2)} kg`,
            `Rs. ${prod.totalAmount.toFixed(2)}`
        ];

        x = margin;
        vals.forEach((v, cIdx) => {
            const align = cIdx === 0 ? "left" : "right";
            const tx = cIdx === 0 ? x + 3 : x + pWidths[cIdx] - 3;
            doc.setFont("helvetica", cIdx === 3 ? "bold" : "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(31, 41, 55);
            doc.text(v, tx, y + 6.5, { align, maxWidth: pWidths[cIdx] - 5 });
            x += pWidths[cIdx];
        });
        y += 10;
    });

    // Footer
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
        "Generated by Uttam Bakery Management System",
        pageWidth / 2,
        Math.min(y + 18, pageHeight - 12),
        { align: "center" }
    );

    const safeName = (clientPrimary.name || "client")
        .replace(/[^a-z0-9]+/gi, "-")
        .toLowerCase();
    doc.save(`Uttam-Bakery-${safeName}-${monthSummary.monthKey}.pdf`);
};
