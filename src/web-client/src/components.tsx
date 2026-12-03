import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
export function Brand({
  variant = "default",
  collapsed = false,
}: {
  variant?: "default" | "inverse";
  collapsed?: boolean;
}) {
  return (
    <Link
      to="/"
      className={`brand ${collapsed ? "is-collapsed" : ""}`}
      aria-label="FitHub — Trang chủ"
      title="FitHub — Trang chủ"
    >
      <span className="brand-icon">
        <img src="/fithub-mark.png" width="38" height="38" alt="" />
      </span>
      {!collapsed && (
        <img
          className="brand-wordmark"
          src={
            variant === "inverse"
              ? "/fithub-wordmark-inverse.png"
              : "/fithub-wordmark.png"
          }
          width="100"
          height="24"
          alt=""
        />
      )}
    </Link>
  );
}
export function PageHeading({
  title,
  description,
  action,
  back,
  section = "Hội viên",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  back?: string;
  section?: string;
}) {
  return (
    <>
      <div className="breadcrumb">FitHub / {section}</div>
      {back && (
        <Link className="back-link" to={back}>
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại
        </Link>
      )}
      <div className="page-heading">
        <div>
          <h1 tabIndex={-1}>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
    </>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "success" | "warning" | "neutral" | "danger";
}) {
  return (
    <span className={`badge ${tone}`}>
      <span className="badge-dot" />
      {children}
    </span>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={`notice ${error ? "notice-error" : ""}`}
    >
      {error ? (
        <AlertCircle size={18} aria-hidden="true" />
      ) : (
        <Check size={18} aria-hidden="true" />
      )}
      <div>{children}</div>
    </div>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <span className="field-error" id={id}>
      {message}
    </span>
  ) : null;
}

export type StatusDropdownTone = "success" | "warning" | "danger" | "neutral";

export interface StatusDropdownOption {
  value: string;
  label: string;
  tone?: StatusDropdownTone;
  count?: number;
}

/** Custom accessible dropdown filter displaying colored status dots and optional counts. */
export function StatusDropdown({
  id,
  ariaLabel,
  value,
  options,
  onChange,
}: {
  id?: string;
  ariaLabel: string;
  value: string;
  options: StatusDropdownOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onDocDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="status-dropdown">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="status-dropdown-trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="status-dropdown-value">
          {selected?.tone && (
            <span className={`status-dot ${selected.tone}`} aria-hidden="true" />
          )}
          <span>
            {selected?.label ?? ""}
            {selected?.count !== undefined ? ` (${selected.count})` : ""}
          </span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`status-dropdown-chevron ${open ? "is-open" : ""}`}
        />
      </button>
      {open && (
        <div role="listbox" aria-label={ariaLabel} className="status-dropdown-menu">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value || "__ALL__"}
                type="button"
                role="option"
                aria-selected={active}
                className={`status-dropdown-option ${active ? "is-selected" : ""}`}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                <span className="status-dropdown-option-main">
                  {option.tone ? (
                    <span className={`status-dot ${option.tone}`} aria-hidden="true" />
                  ) : (
                    <span className="status-dot-spacer" aria-hidden="true" />
                  )}
                  <span>{option.label}</span>
                </span>
                {option.count !== undefined && (
                  <span className="status-dropdown-count">{option.count}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Unified single-icon search box avoiding duplicate browser search-clear buttons. */
export function SearchInput({
  id,
  ariaLabel,
  placeholder,
  value,
  onChange,
  onCompositionStart,
  onCompositionEnd,
  className,
}: {
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onCompositionStart?: () => void;
  onCompositionEnd?: () => void;
  className?: string;
}) {
  return (
    <div className={`search-input-box ${className ?? ""}`}>
      <Search size={16} aria-hidden="true" className="search-input-icon" />
      <input
        id={id}
        type="text"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onCompositionStart={onCompositionStart}
        onCompositionEnd={onCompositionEnd}
      />
      {value.length > 0 && (
        <button
          type="button"
          className="search-input-clear"
          aria-label="Xóa từ khóa tìm kiếm"
          title="Xóa từ khóa"
          onClick={() => onChange("")}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
