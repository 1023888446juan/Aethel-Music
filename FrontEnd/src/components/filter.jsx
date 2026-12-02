import { useEffect, useRef } from "react";

export const SORT_OPTIONS = [
    { id: "alphabetical", label: "Orden Alfabetico" },
    { id: "recent", label: "Recien agregados" }
];

function FilterMenu({
    isOpen = false,
    sortBy = "recent",
    onSelectSort,
    sortDirection = "descending",
    onSelectDirection,
    onClose
}) {
    const menuRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;

        const handleOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                if (!event.target.closest(".sort-text")) {
                    onClose?.();
                }
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") onClose?.();
        };

        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            ref={menuRef}
            className="sort-dropdown"
            role="menu"
            aria-label="Ordenar canciones"
        >
            <span className="sort-dropdown-label">ORDENAR POR</span>
            {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.id;
                return (
                    <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        className={`sort-dropdown-option ${active ? "is-active" : ""}`}
                        onClick={() => {
                            onSelectSort?.(opt.id);
                            onClose?.();
                        }}
                    >
                        <span>{opt.label}</span>
                        {active && <span className="sort-check">✓</span>}
                    </button>
                );
            })}
            <div className="sort-dropdown-divider" role="separator" />
            <span className="sort-dropdown-label">DIRECCIÓN</span>
            {[
                { id: "ascending", label: "Ascendente ↑" },
                { id: "descending", label: "Descendente ↓" }
            ].map((option) => {
                const active = sortDirection === option.id;
                return (
                    <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        className={`sort-dropdown-option ${active ? "is-active" : ""}`}
                        onClick={() => {
                            onSelectDirection?.(option.id);
                            onClose?.();
                        }}
                    >
                        <span>{option.label}</span>
                        {active && <span className="sort-check">✓</span>}
                    </button>
                );
            })}
        </div>
    );
}

export default FilterMenu;



