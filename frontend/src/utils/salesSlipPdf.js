import { jsPDF } from "jspdf";
import { parseBoxWeightInKg } from "./vehicleSlipPdf";

/**
 * Normalize a client's identity key so duplicate client-product rows group together.
 */
export const getClientIdentityKey = (client) => {
    if (!client) return "";
    return JSON.stringify([
        (client.name || "").trim().toLowerCase(),
        (client.number || "").trim().toLowerCase(),
        (client.address || "").trim().toLowerCase()
    ]);
};

/**
 * Compute derived weight and total amount metrics for a single delivery row.
 */
export const getDeliveryMetrics = (delivery) => {
    const boxes = Number(delivery?.boxes) || 0;
    const rate = Number(delivery?.rate) || 0;
    const unitWeightKg = delivery?.product
        ? parseBoxWeightInKg(delivery.product.weightofbox)
        : 0;

    return {
        boxes,
        rate,
        unitWeightKg,
        totalWeightKg: boxes * unitWeightKg,
        totalAmount: boxes * rate,
        productLabel:
            delivery?.product?.name ||
            delivery?.product?.productName ||
            (delivery?.product?.id ? `Product #${delivery.product.id}` : "-"),
        boxWeightLabel: delivery?.product?.weightofbox || "-",
        formattedDate: delivery?.createdAt
            ? new Date(delivery.createdAt).toLocaleString("en-IN")
            : "-"
    };
};

/**
 * Summarize an array of delivery rows into combined totals and item details.
 */
export const summarizeDeliveryGroup = (items) => {
    const list = Array.isArray(items) ? items : items ? [items] : [];
    const primary = list[0] || {};

    let totalBoxes = 0;
    let totalWeightKg = 0;
    let totalAmount = 0;

    const detailedItems = list.map((item) => {
        const metrics = getDeliveryMetrics(item);
        totalBoxes += metrics.boxes;
        totalWeightKg += metrics.totalWeightKg;
        totalAmount += metrics.totalAmount;

        return {
            ...item,
            metrics
        };
    });

    return {
        groupKey: list.map((item) => item.id).join("-"),
        primary,
        items: detailedItems,
        totalBoxes,
        totalWeightKg,
        totalAmount,
        formattedDate: primary?.createdAt
            ? new Date(primary.createdAt).toLocaleString("en-IN")
            : "-"
    };
};

/**
 * Group delivery rows sharing the same client, deliveredBy, and submission time window.
 */
export const groupDeliveryEntries = (deliveries = []) => {
    if (!Array.isArray(deliveries) || deliveries.length === 0) return [];

    const GROUP_WINDOW_MS = 15000;

    const indexed = deliveries.map((item, originalIndex) => {
        const parsedTime = item?.createdAt
            ? new Date(item.createdAt).getTime()
            : NaN;

        return {
            item,
            originalIndex,
            timeMs: Number.isNaN(parsedTime) ? null : parsedTime,
            clientKey: item?.client
                ? getClientIdentityKey(item.client) || String(item.client.id || "")
                : "",
            deliveredByKey: (item?.deliveredBy || "").trim().toLowerCase()
        };
    });

    const sorted = [...indexed].sort((a, b) => {
        if (a.clientKey !== b.clientKey) {
            return a.clientKey.localeCompare(b.clientKey);
        }
        if (a.deliveredByKey !== b.deliveredByKey) {
            return a.deliveredByKey.localeCompare(b.deliveredByKey);
        }
        if (a.timeMs !== null && b.timeMs !== null && a.timeMs !== b.timeMs) {
            return a.timeMs - b.timeMs;
        }
        return (Number(a.item?.id) || 0) - (Number(b.item?.id) || 0);
    });

    const clusters = [];

    for (const entry of sorted) {
        const lastCluster = clusters[clusters.length - 1];
        const canMerge =
            lastCluster &&
            lastCluster.clientKey === entry.clientKey &&
            lastCluster.deliveredByKey === entry.deliveredByKey &&
            ((entry.timeMs !== null &&
                lastCluster.lastTimeMs !== null &&
                Math.abs(entry.timeMs - lastCluster.lastTimeMs) <= GROUP_WINDOW_MS) ||
                (entry.timeMs === null && lastCluster.lastTimeMs === null));

        if (canMerge) {
            lastCluster.entries.push(entry);
            if (entry.timeMs !== null) {
                lastCluster.lastTimeMs = entry.timeMs;
            }
            lastCluster.minOriginalIndex = Math.min(
                lastCluster.minOriginalIndex,
                entry.originalIndex
            );
        } else {
            clusters.push({
                clientKey: entry.clientKey,
                deliveredByKey: entry.deliveredByKey,
                lastTimeMs: entry.timeMs,
                minOriginalIndex: entry.originalIndex,
                entries: [entry]
            });
        }
    }

    clusters.sort((a, b) => a.minOriginalIndex - b.minOriginalIndex);

    return clusters.map((cluster) => {
        const items = cluster.entries
            .slice()
            .sort((a, b) => (Number(a.item?.id) || 0) - (Number(b.item?.id) || 0))
            .map((e) => e.item);

        return summarizeDeliveryGroup(items);
    });
};

/**
 * Generate and directly download an Uttam Bakery branded PDF slip for a delivery group.
 */
export const downloadDeliverySlipPdf = (deliveryOrGroup) => {
    const rawItems = Array.isArray(deliveryOrGroup)
        ? deliveryOrGroup
        : deliveryOrGroup?.items
            ? deliveryOrGroup.items
            : deliveryOrGroup
                ? [deliveryOrGroup]
                : [];

    if (rawItems.length === 0) return;

    const summary = summarizeDeliveryGroup(rawItems);
    const { primary, items } = summary;
    const client = primary?.client || {};

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;

    // Top brand header band
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(margin - 4, 12, contentWidth + 8, 34, 4, 4, "F");
    doc.setFillColor(5, 150, 105);
    doc.rect(margin - 4, 44, contentWidth + 8, 1.2, "F");

    // Brand logo badge ("U")
    doc.setFillColor(30, 64, 175);
    doc.roundedRect(margin + 2, 18, 16, 16, 3.5, 3.5, "F");
    doc.setDrawColor(5, 150, 105);
    doc.setLineWidth(0.8);
    doc.roundedRect(margin + 2, 18, 16, 16, 3.5, 3.5, "S");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("U", margin + 10, 29, { align: "center" });

    // Brand title & subtitle
    doc.setTextColor(23, 37, 84);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.text("UTTAM BAKERY", margin + 23, 25);

    doc.setTextColor(4, 120, 87);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("MANAGEMENT SYSTEM  |  SALES & DELIVERY SLIP", margin + 23, 31);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
        `Customer Delivery Invoice (${items.length} ${items.length === 1 ? "Product" : "Products"})`,
        margin + 23,
        36
    );

    // Slip No & Date on top right
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(167, 243, 208);
    doc.setLineWidth(0.4);
    doc.roundedRect(pageWidth - margin - 52, 17, 50, 22, 2.5, 2.5, "FD");

    doc.setTextColor(6, 95, 70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`BILL NO: #${primary.id ?? "-"}`, pageWidth - margin - 27, 24, {
        align: "center"
    });

    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(summary.formattedDate, pageWidth - margin - 27, 32, {
        align: "center",
        maxWidth: 46
    });

    // Client & Delivery Info Section
    let y = 54;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 32, 2.5, 2.5, "FD");

    const halfWidth = contentWidth / 2;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("CLIENT NAME", margin + 5, y + 7);
    doc.text("DELIVERED BY", margin + halfWidth + 5, y + 7);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(String(client.name || "-"), margin + 5, y + 13.5, {
        maxWidth: halfWidth - 10
    });
    doc.text(String(primary.deliveredBy || "-"), margin + halfWidth + 5, y + 13.5, {
        maxWidth: halfWidth - 10
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    doc.text(`Phone: ${client.number || "-"}`, margin + 5, y + 21, {
        maxWidth: halfWidth - 10
    });
    doc.text(
        `Items: ${items.length}  |  Total Boxes: ${summary.totalBoxes}`,
        margin + halfWidth + 5,
        y + 21
    );

    doc.text(`Address: ${client.address || "-"}`, margin + 5, y + 27.5, {
        maxWidth: contentWidth - 10
    });

    // Item Details Table
    y = 94;
    const colWidths = [12, 56, 20, 28, 28, 34];
    const headers = [
        "#",
        "Product",
        "Boxes",
        "Total Wt",
        "Rate (Rs.)",
        "Total (Rs.)"
    ];

    const drawTableHeader = (startY) => {
        doc.setFillColor(23, 37, 84);
        doc.roundedRect(margin, startY, contentWidth, 10, 1.5, 1.5, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);

        let x = margin;
        headers.forEach((header, idx) => {
            const isTextCol = idx === 0 || idx === 1;
            const align = isTextCol ? "left" : "right";
            const textX = isTextCol ? x + 3 : x + colWidths[idx] - 3;
            doc.text(header, textX, startY + 6.5, { align });
            x += colWidths[idx];
        });
    };

    drawTableHeader(y);
    y += 10;

    items.forEach((item, index) => {
        if (y > pageHeight - 72) {
            doc.addPage();
            y = 20;
            drawTableHeader(y);
            y += 10;
        }

        const m = item.metrics;
        const rowBg = index % 2 === 0 ? [255, 255, 255] : [248, 250, 252];
        doc.setFillColor(...rowBg);
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentWidth, 12, "FD");

        const productWithWeight =
            m.boxWeightLabel && m.boxWeightLabel !== "-"
                ? `${m.productLabel} (${m.boxWeightLabel})`
                : String(m.productLabel);

        const rowValues = [
            String(index + 1),
            productWithWeight,
            String(m.boxes),
            `${m.totalWeightKg.toFixed(2)} kg`,
            `Rs. ${m.rate.toFixed(2)}`,
            `Rs. ${m.totalAmount.toFixed(2)}`
        ];

        let x = margin;
        rowValues.forEach((val, colIdx) => {
            const isTextCol = colIdx === 0 || colIdx === 1;
            const align = isTextCol ? "left" : "right";
            const textX = isTextCol ? x + 3 : x + colWidths[colIdx] - 3;
            doc.setFont("helvetica", colIdx === 5 ? "bold" : "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(
                colIdx === 5 ? 6 : 31,
                colIdx === 5 ? 95 : 41,
                colIdx === 5 ? 70 : 55
            );
            doc.text(val, textX, y + 7.5, {
                align,
                maxWidth: colWidths[colIdx] - 5
            });
            x += colWidths[colIdx];
        });

        y += 12;
    });

    if (y > pageHeight - 65) {
        doc.addPage();
        y = 24;
    }

    // Summary Boxes
    y += 10;
    const summaryWidth = (contentWidth - 8) / 3;
    const summaryItems = [
        {
            label: "TOTAL BOXES",
            value: `${summary.totalBoxes} Boxes`,
            bg: [248, 250, 252],
            border: [226, 232, 240],
            text: [17, 24, 39]
        },
        {
            label: "TOTAL WEIGHT",
            value: `${summary.totalWeightKg.toFixed(2)} kg`,
            bg: [255, 251, 235],
            border: [253, 230, 138],
            text: [146, 64, 14]
        },
        {
            label: "GRAND TOTAL AMOUNT",
            value: `Rs. ${summary.totalAmount.toFixed(2)}`,
            bg: [236, 253, 245],
            border: [110, 231, 183],
            text: [6, 95, 70]
        }
    ];

    summaryItems.forEach((box, idx) => {
        const boxX = margin + idx * (summaryWidth + 4);
        doc.setFillColor(...box.bg);
        doc.setDrawColor(...box.border);
        doc.roundedRect(boxX, y, summaryWidth, 18, 2, 2, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(box.label, boxX + 4, y + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(...box.text);
        doc.text(box.value, boxX + 4, y + 14);
    });

    // Signature & Footer
    y += 30;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin + 4, y + 14, margin + 62, y + 14);
    doc.line(pageWidth - margin - 62, y + 14, pageWidth - margin - 4, y + 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Client / Receiver Signature", margin + 33, y + 19, { align: "center" });
    doc.text("Authorized Signatory", pageWidth - margin - 33, y + 19, {
        align: "center"
    });

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 26, pageWidth - margin, y + 26);

    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
        "Generated by Uttam Bakery Management System",
        pageWidth / 2,
        y + 32,
        { align: "center" }
    );

    doc.save(`Uttam-Bakery-Delivery-Slip-${primary.id ?? "entry"}.pdf`);
};
