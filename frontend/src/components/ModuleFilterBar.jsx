import React, { useId } from "react";
import { Filter, RotateCcw, Search } from "lucide-react";

/**
 * Reusable responsive filter toolbar tailored per module via search, select dropdowns, and date range.
 */
const ModuleFilterBar = ({
    searchValue = "",
    onSearchChange,
    searchPlaceholder = "Search...",
    selects = [],
    dateRange = null,
    hasActiveFilters = false,
    onClear,
    summaryText = ""
}) => {
    const baseId = useId();

    return (
        <section className="module-filter-bar" aria-label="Filters">
            <div className="module-filter-top">
                <div className="module-filter-title">
                    <Filter size={15} />
                    <span>Filter Records</span>
                </div>

                <div className="module-filter-top-right">
                    {summaryText && (
                        <span className="module-filter-summary">
                            {summaryText}
                        </span>
                    )}

                    {hasActiveFilters && onClear && (
                        <button
                            type="button"
                            className="module-filter-clear-btn"
                            onClick={onClear}
                        >
                            <RotateCcw size={13} />
                            Clear Filters
                        </button>
                    )}
                </div>
            </div>

            <div className="module-filter-controls">
                {onSearchChange && (
                    <div className="module-filter-field module-filter-search-field">
                        <label htmlFor={`${baseId}-search`}>Search</label>
                        <div className="module-filter-input-wrap">
                            <Search
                                size={15}
                                className="module-filter-search-icon"
                            />
                            <input
                                id={`${baseId}-search`}
                                type="search"
                                value={searchValue}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder={searchPlaceholder}
                            />
                        </div>
                    </div>
                )}

                {selects.map((sel) => (
                    <div key={sel.id} className="module-filter-field">
                        <label htmlFor={`${baseId}-${sel.id}`}>
                            {sel.label}
                        </label>
                        <select
                            id={`${baseId}-${sel.id}`}
                            value={sel.value}
                            onChange={(e) => sel.onChange(e.target.value)}
                        >
                            <option value="">
                                {sel.placeholder || `All ${sel.label}`}
                            </option>
                            {(sel.options || []).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                ))}

                {dateRange && (
                    <>
                        <div className="module-filter-field">
                            <label htmlFor={`${baseId}-from`}>
                                {dateRange.fromLabel || "From Date"}
                            </label>
                            <input
                                id={`${baseId}-from`}
                                type="date"
                                value={dateRange.fromValue}
                                onChange={(e) =>
                                    dateRange.onFromChange(e.target.value)
                                }
                            />
                        </div>

                        <div className="module-filter-field">
                            <label htmlFor={`${baseId}-to`}>
                                {dateRange.toLabel || "To Date"}
                            </label>
                            <input
                                id={`${baseId}-to`}
                                type="date"
                                value={dateRange.toValue}
                                onChange={(e) =>
                                    dateRange.onToChange(e.target.value)
                                }
                            />
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

export default ModuleFilterBar;
