import { authFetch } from "./auth";
import { groupVehicleEntries } from "./vehicleSlipPdf";

const VEHICLE_API_URL = "http://localhost:8081/api/vehicle";
const ALL_VEHICLES_HISTORY_KEY = "uttam_bakery_all_vehicles_history_v1";

const normalize = (val) => (val || "").toString().trim().toLowerCase();

/**
 * Read permanent vehicle records map from localStorage.
 */
const readHistoryMap = () => {
    try {
        const raw = localStorage.getItem(ALL_VEHICLES_HISTORY_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
};

const writeHistoryMap = (map) => {
    try {
        localStorage.setItem(ALL_VEHICLES_HISTORY_KEY, JSON.stringify(map));
    } catch (error) {
        console.error("Failed to persist all vehicles history:", error);
    }
};

/**
 * Sync newly fetched API vehicles into the permanent non-deletable All Vehicle List.
 * Existing entries keep their original added stock so deductions only affect live stock.
 */
export const syncPermanentVehicleHistory = (apiVehicles = []) => {
    const map = readHistoryMap();
    let changed = false;

    for (const v of apiVehicles) {
        if (!v || v.id === undefined || v.id === null) continue;
        const key = String(v.id);
        if (!map[key]) {
            map[key] = v;
            changed = true;
        }
    }

    if (changed) {
        writeHistoryMap(map);
    }

    return Object.values(map).sort((a, b) => Number(a.id) - Number(b.id));
};

/**
 * Explicitly insert or update a record in the permanent All Vehicle List (used on Vehicle create/edit).
 */
export const upsertPermanentVehicleRecord = (vehicle) => {
    if (!vehicle || vehicle.id === undefined || vehicle.id === null) return;
    const map = readHistoryMap();
    map[String(vehicle.id)] = vehicle;
    writeHistoryMap(map);
};

/**
 * Return all permanent vehicle records grouped for display.
 */
export const getPermanentGroupedVehicles = () => {
    const list = Object.values(readHistoryMap()).sort(
        (a, b) => Number(a.id) - Number(b.id)
    );
    return groupVehicleEntries(list);
};

/**
 * Check whether a vehicle item row matches the requested product by ID or type/name.
 */
export const matchVehicleItemToProduct = (
    vehicleItem,
    productId,
    productName
) => {
    const vProdId = vehicleItem?.product?.id;
    if (productId && vProdId && String(vProdId) === String(productId)) {
        return true;
    }

    const vName = normalize(vehicleItem?.type || vehicleItem?.product?.name);
    const reqName = normalize(productName);
    return Boolean(vName && reqName && vName === reqName);
};

/**
 * Format a grouped vehicle option label including driver, owner, date, and total stock.
 */
export const formatVehicleDropdownLabel = (group) => {
    if (!group?.primary) return "";
    const driver = group.primary.driverName || "Vehicle";
    const owner = group.primary.vehicleOwnerName
        ? ` (${group.primary.vehicleOwnerName})`
        : "";
    const datePart = group.formattedDate || "-";
    return `${driver}${owner} — ${datePart} (Stock: ${group.totalStock} boxes)`;
};

/**
 * Build a product-wise remaining stock summary for a selected vehicle group.
 */
export const getVehicleStockSummaryList = (group) => {
    if (!group?.items) return [];
    const map = new Map();

    for (const item of group.items) {
        const label = item.metrics?.productLabel || item.type || "-";
        const key = item.product?.id
            ? `id-${item.product.id}`
            : `name-${normalize(label)}`;
        const stock = Number(item.stock) || 0;

        if (!map.has(key)) {
            map.set(key, {
                key,
                productId: item.product?.id ?? null,
                productName: label,
                stock: 0
            });
        }
        map.get(key).stock += stock;
    }

    return Array.from(map.values());
};

const toVehicleGroupList = (vehicleGroups) => {
    const raw = Array.isArray(vehicleGroups)
        ? vehicleGroups
        : vehicleGroups
        ? [vehicleGroups]
        : [];
    const seen = new Set();
    return raw.filter((g) => {
        if (!g || !Array.isArray(g.items)) return false;
        const key = g.groupKey || g.primary?.id;
        if (key && seen.has(key)) return false;
        if (key) seen.add(key);
        return true;
    });
};

const simulateVehicleDeduction = (vehicleGroups, requestedItems = []) => {
    const groups = toVehicleGroupList(vehicleGroups);
    if (groups.length === 0) {
        return {
            valid: false,
            message: "Please select a vehicle to deduct stock.",
            workingItems: []
        };
    }

    const workingGroups = groups.map((group) => ({
        groupKey: group.groupKey,
        items: group.items.map((item) => ({
            ...item,
            remainingStock: Number(item.stock) || 0
        }))
    }));

    // Aggregate requested boxes per product across rows so totals validate cleanly
    const groupedRequests = new Map();

    for (const req of requestedItems) {
        const qty = Number(req.boxes) || 0;
        if (qty <= 0) continue;

        const key = req.productId
            ? `id-${req.productId}`
            : `name-${normalize(req.productName)}`;

        if (!groupedRequests.has(key)) {
            groupedRequests.set(key, {
                productId: req.productId,
                productName: req.productName || "Selected Product",
                qty: 0
            });
        }
        groupedRequests.get(key).qty += qty;
    }

    // Validate & deduct sequentially across selected vehicles (Vehicle 1 -> Vehicle 2 -> ...)
    for (const req of groupedRequests.values()) {
        const matching = workingGroups.flatMap((g) =>
            g.items.filter((item) =>
                matchVehicleItemToProduct(item, req.productId, req.productName)
            )
        );
        const available = matching.reduce(
            (sum, item) => sum + item.remainingStock,
            0
        );

        if (available <= 0) {
            return {
                valid: false,
                message: `Selected ${
                    workingGroups.length > 1 ? "vehicles do" : "vehicle does"
                } not have stock for "${req.productName}".`,
                workingItems: []
            };
        }

        if (req.qty > available) {
            return {
                valid: false,
                message: `Insufficient stock on selected ${
                    workingGroups.length > 1 ? "vehicles" : "vehicle"
                } for "${req.productName}". Available: ${available} boxes, Requested: ${req.qty} boxes.`,
                workingItems: []
            };
        }

        let toDeduct = req.qty;
        for (const vItem of matching) {
            if (toDeduct <= 0) break;
            if (vItem.remainingStock <= 0) continue;
            const take = Math.min(vItem.remainingStock, toDeduct);
            vItem.remainingStock -= take;
            toDeduct -= take;
        }
    }

    return {
        valid: true,
        workingItems: workingGroups.flatMap((g) => g.items)
    };
};

/**
 * Validate that the selected vehicle group(s) have enough stock for every requested product type.
 */
export const validateVehicleStockForDeduction = (
    vehicleGroups,
    requestedItems = []
) => {
    const { valid, message } = simulateVehicleDeduction(
        vehicleGroups,
        requestedItems
    );
    return valid ? { valid: true } : { valid: false, message };
};

/**
 * Deduct boxes by product type from selected vehicle(s); delete vehicle rows when stock hits 0.
 */
export const deductVehicleStock = async (vehicleGroups, requestedItems = []) => {
    const groups = toVehicleGroupList(vehicleGroups);
    if (groups.length === 0) return;

    // Ensure original vehicle entries are preserved permanently before live deduction/detachment
    for (const group of groups) {
        syncPermanentVehicleHistory(group.items);
    }

    const simulation = simulateVehicleDeduction(groups, requestedItems);
    if (!simulation.valid) {
        throw new Error(simulation.message);
    }

    // Persist changes to backend: update rows with stock > 0, detach (delete) rows that hit 0
    for (const vItem of simulation.workingItems) {
        const originalStock = Number(vItem.stock) || 0;
        if (vItem.remainingStock === originalStock) continue;

        if (vItem.remainingStock <= 0) {
            const response = await authFetch(
                `${VEHICLE_API_URL}/delete/${vItem.id}`,
                { method: "DELETE" }
            );
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(
                    err.message ||
                        `Failed to detach empty vehicle item #${vItem.id}`
                );
            }
        } else {
            const response = await authFetch(
                `${VEHICLE_API_URL}/update/${vItem.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        driverName: vItem.driverName,
                        vehicleOwnerName: vItem.vehicleOwnerName || "",
                        product: {
                            id: Number(vItem.product?.id)
                        },
                        boxs: String(vItem.remainingStock),
                        type: vItem.type || vItem.product?.name || "",
                        stock: vItem.remainingStock,
                        rate: Number(vItem.rate)
                    })
                }
            );
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(
                    err.message ||
                        `Failed to update vehicle stock for #${vItem.id}`
                );
            }
        }
    }
};
