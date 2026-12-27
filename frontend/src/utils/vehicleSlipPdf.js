import { jsPDF } from "jspdf";

/**
 * Parse a product's box weight string (e.g. "500g", "2.5 kg") into kilograms.
 */
export const parseBoxWeightInKg = (weightStr) => {
    if (!weightStr) return 0;

    const clean = weightStr.toString().trim().toLowerCase();
    const num = parseFloat(clean);

    if (isNaN(num)) return 0;

    if (clean.includes("g") && !clean.includes("kg")) {
        return num / 1000;
    }

    return num;
};

/**
 * Compute derived weight, rate, and total metrics for a single vehicle entry.
 */
export const getVehicleSlipMetrics = (vehicle) => {
    const boxes = Number(vehicle?.boxs) || Number(vehicle?.stock) || 0;
    const stock = Number(vehicle?.stock) || 0;
    const rate = Number(vehicle?.rate) || 0;
    const unitWeightKg = vehicle?.product
        ? parseBoxWeightInKg(vehicle.product.weightofbox)
        : 0;

    return {
        boxes,
        stock,
        rate,
        unitWeightKg,
        totalWeightKg: stock * unitWeightKg,
        totalAmount: stock * rate,
        productLabel: vehicle?.type || vehicle?.product?.name || "-",
        boxWeightLabel: vehicle?.product?.weightofbox || "-",
        formattedDate: vehicle?.createdAt
            ? new Date(vehicle.createdAt).toLocaleString("en-IN")
            : "-"
    };
};

/**
 * Build combined group summary (totals + items) from an array of vehicle entries.
 */
export const summarizeVehicleGroup = (items) => {
    const list = Array.isArray(items) ? items : items ? [items] : [];
    const primary = list[0] || {};

    let totalBoxes = 0;
    let totalStock = 0;
    let totalWeightKg = 0;
    let totalAmount = 0;

    const detailedItems = list.map((item) => {
        const metrics = getVehicleSlipMetrics(item);
        totalBoxes += metrics.boxes;
        totalStock += metrics.stock;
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
        totalStock,
        totalWeightKg,
        totalAmount,
        formattedDate: primary?.createdAt
            ? new Date(primary.createdAt).toLocaleString("en-IN")
            : "-"
    };
};

/**
 * Group individual vehicle rows that share the same driver, owner, and submission window.
 */
export const groupVehicleEntries = (vehicles = []) => {
    if (!Array.isArray(vehicles) || vehicles.length === 0) return [];

    const GROUP_WINDOW_MS = 15000;

    const indexed = vehicles.map((item, originalIndex) => {
        const parsedTime = item?.createdAt
            ? new Date(item.createdAt).getTime()
            : NaN;
        return {
            item,
            originalIndex,
            timeMs: Number.isNaN(parsedTime) ? null : parsedTime,
            driverKey: (item?.driverName || "").trim().toLowerCase(),
            ownerKey: (item?.vehicleOwnerName || "").trim().toLowerCase()
        };
    });

    // Cluster items belonging to the same driver, owner, and submission timestamp window
    const sorted = [...indexed].sort((a, b) => {
        if (a.driverKey !== b.driverKey) {
            return a.driverKey.localeCompare(b.driverKey);
        }
        if (a.ownerKey !== b.ownerKey) {
            return a.ownerKey.localeCompare(b.ownerKey);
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
            lastCluster.driverKey === entry.driverKey &&
            lastCluster.ownerKey === entry.ownerKey &&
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
                driverKey: entry.driverKey,
                ownerKey: entry.ownerKey,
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

        return summarizeVehicleGroup(items);
    });
};

/**
 * Generate and directly download an Uttam Bakery branded PDF slip for one or more vehicle rows.
 */
export const downloadVehicleSlipPdf = (vehicleOrGroup) => {
    const rawItems = Array.isArray(vehicleOrGroup)
        ? vehicleOrGroup
        : vehicleOrGroup?.items
            ? vehicleOrGroup.items
            : vehicleOrGroup
                ? [vehicleOrGroup]
                : [];

    if (rawItems.length === 0) return;

    const summary = summarizeVehicleGroup(rawItems);
    const { primary, items } = summary;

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
    doc.setFillColor(255, 251, 235);
    doc.roundedRect(margin - 4, 12, contentWidth + 8, 34, 4, 4, "F");
    doc.setFillColor(217, 119, 6);
    doc.rect(margin - 4, 44, contentWidth + 8, 1.2, "F");

    // Brand logo badge ("U") matching Navbar branding
    doc.setFillColor(30, 64, 175);
    doc.roundedRect(margin + 2, 18, 16, 16, 3.5, 3.5, "F");
    doc.setDrawColor(217, 119, 6);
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

    doc.setTextColor(180, 83, 9);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("MANAGEMENT SYSTEM  |  VEHICLE STOCK SLIP", margin + 23, 31);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
        `Official Incoming Stock Receipt (${items.length} ${items.length === 1 ? "Product" : "Products"})`,
        margin + 23,
        36
    );

    // Slip No & Date on top right
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(253, 230, 138);
    doc.setLineWidth(0.4);
    doc.roundedRect(pageWidth - margin - 52, 17, 50, 22, 2.5, 2.5, "FD");

    doc.setTextColor(146, 64, 14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`SLIP NO: #${primary.id ?? "-"}`, pageWidth - margin - 27, 24, {
        align: "center"
    });

    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(summary.formattedDate, pageWidth - margin - 27, 32, {
        align: "center",
        maxWidth: 46
    });

    // Vehicle & Driver Info Section
    let y = 54;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 26, 2.5, 2.5, "FD");

    const halfWidth = contentWidth / 2;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("DRIVER NAME", margin + 5, y + 7);
    doc.text("VEHICLE OWNER NAME", margin + halfWidth + 5, y + 7);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39);
    doc.text(String(primary.driverName || "-"), margin + 5, y + 14, {
        maxWidth: halfWidth - 10
    });
    doc.text(
        String(primary.vehicleOwnerName || "-"),
        margin + halfWidth + 5,
        y + 14,
        { maxWidth: halfWidth - 10 }
    );

    const idRangeText =
        items.length > 1
            ? `Entry IDs: #${items.map((item) => item.id).join(", #")}`
            : `Entry ID: #${primary.id ?? "-"}`;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    doc.text(idRangeText, margin + 5, y + 22, { maxWidth: halfWidth - 10 });
    doc.text(
        `Total Products: ${items.length}  |  Total Boxes: ${summary.totalBoxes}`,
        margin + halfWidth + 5,
        y + 22
    );

    // Item Details Table
    y = 88;
    const colWidths = [12, 46, 18, 18, 26, 26, 32];
    const headers = [
        "#",
        "Product",
        "Boxes",
        "Stock",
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
            String(item.boxs || m.boxes || "-"),
            String(m.stock),
            `${m.totalWeightKg.toFixed(2)} kg`,
            `Rs. ${m.rate.toFixed(2)}`,
            `Rs. ${m.totalAmount.toFixed(2)}`
        ];

        let x = margin;
        rowValues.forEach((val, colIdx) => {
            const isTextCol = colIdx === 0 || colIdx === 1;
            const align = isTextCol ? "left" : "right";
            const textX = isTextCol ? x + 3 : x + colWidths[colIdx] - 3;
            doc.setFont("helvetica", colIdx === 6 ? "bold" : "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(
                colIdx === 6 ? 6 : 31,
                colIdx === 6 ? 95 : 41,
                colIdx === 6 ? 70 : 55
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
            label: "TOTAL STOCK / BOXES",
            value: `${summary.totalStock} Boxes`,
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
    doc.text("Driver Signature", margin + 33, y + 19, { align: "center" });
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

    doc.save(`Uttam-Bakery-Vehicle-Slip-${primary.id ?? "entry"}.pdf`);
};
