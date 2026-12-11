import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import "./SparesMultiSelect.css";

function SparesMultiSelect({
  spares = [],
  selectedIds = [],
  onChange,
  preferredCategory = "domestic",
  placeholder = "Click dropdown or search replacement spares (e.g. FR, Sediment, Pump)...",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    function handleOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const selectedSpares = useMemo(
    () => spares.filter((s) => selectedIds.includes(s.id)),
    [spares, selectedIds]
  );

  const filteredSpares = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? spares.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q) ||
            s.component_type.toLowerCase().includes(q)
        )
      : spares;

    // Prioritize spares matching the ticket's domestic/commercial category first
    return [...matches].sort((a, b) => {
      const score = (item) => {
        if (item.category === preferredCategory) return 0;
        if (item.category === "both") return 1;
        return 2;
      };
      const diff = score(a) - score(b);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }, [spares, query, preferredCategory]);

  function toggleSpare(spareId) {
    if (selectedIds.includes(spareId)) {
      onChange(selectedIds.filter((id) => id !== spareId));
    } else {
      onChange([...selectedIds, spareId]);
    }
  }

  return (
    <div className="sms-wrap" ref={containerRef}>
      <div
        className={`sms-control ${open ? "open" : ""}`}
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        <div className="sms-chips-area">
          {selectedSpares.map((spare) => (
            <span key={spare.id} className="sms-chip">
              {spare.name}
              <button
                type="button"
                aria-label={`Remove ${spare.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSpare(spare.id);
                }}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}

          <input
            ref={inputRef}
            type="text"
            className="sms-input"
            value={query}
            placeholder={
              selectedSpares.length === 0 ? placeholder : "Add another spare..."
            }
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
          />
        </div>

        <button
          type="button"
          className="sms-chevron-btn"
          aria-label={open ? "Close spares list" : "Open spares list"}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
        >
          <ChevronDown
            size={17}
            className={open ? "rotated" : ""}
            aria-hidden="true"
          />
        </button>
      </div>

      {open && (
        <div className="sms-menu" role="listbox" aria-multiselectable="true">
          <div className="sms-menu-hint">
            <Search size={13} aria-hidden="true" />
            <span>
              Showing {filteredSpares.length} spares (select multiple — auto-syncs
              to customer unit &amp; due dates)
            </span>
          </div>

          {filteredSpares.length === 0 ? (
            <div className="sms-empty">
              No spares match &ldquo;{query}&rdquo;. Admin can add new spares
              under Manage Spares List.
            </div>
          ) : (
            <ul className="sms-options">
              {filteredSpares.map((spare) => {
                const isSelected = selectedIds.includes(spare.id);
                return (
                  <li key={spare.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`sms-option ${isSelected ? "selected" : ""}`}
                      onClick={() => toggleSpare(spare.id)}
                    >
                      <span className="sms-option-check">
                        {isSelected && <Check size={13} aria-hidden="true" />}
                      </span>

                      <span className="sms-option-main">
                        <strong>{spare.name}</strong>
                        <small>
                          {spare.default_due_months
                            ? `Cycle: ${spare.default_due_months} mo`
                            : spare.component_type === "pre_filter"
                              ? "Auto household pre-filter cycle"
                              : "Logs today's install date"}
                          {spare.default_cost
                            ? ` • ₹${spare.default_cost}`
                            : ""}
                          {spare.default_warranty_months > 0 &&
                          spare.category === "commercial"
                            ? ` • ${spare.default_warranty_months}m Mfr Warranty`
                            : ""}
                        </small>
                      </span>

                      <span className={`sms-cat-badge sms-cat-${spare.category}`}>
                        {spare.category === "both" ? "All" : spare.category}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default SparesMultiSelect;