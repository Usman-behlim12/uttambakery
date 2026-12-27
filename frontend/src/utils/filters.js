/**
 * Normalize text for case-insensitive trimmed matching.
 */
export const normalizeFilterText = (value) =>
    (value ?? "").toString().trim().toLowerCase();

/**
 * Check if any searchable field contains the normalized search query.
 */
export const matchesSearchQuery = (query, fields = []) => {
    const clean = normalizeFilterText(query);
    if (!clean) return true;

    return fields.some((field) =>
        normalizeFilterText(field).includes(clean)
    );
};

/**
 * Convert a date string or timestamp into local YYYY-MM-DD for range comparisons.
 */
export const toLocalDateString = (dateValue) => {
    if (!dateValue) return "";

    if (typeof dateValue === "string") {
        const trimmed = dateValue.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
            return trimmed;
        }
    }

    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) return "";

    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

/**
 * Check whether a record's date falls within an inclusive [dateFrom, dateTo] range.
 */
export const matchesDateRange = (dateValue, dateFrom, dateTo) => {
    if (!dateFrom && !dateTo) return true;

    const recordDate = toLocalDateString(dateValue);
    if (!recordDate) return false;

    if (dateFrom && recordDate < dateFrom) return false;
    if (dateTo && recordDate > dateTo) return false;

    return true;
};
