"use client";

import { useRouter } from "next/navigation";

// The Role/Status dropdowns from Figma 478:713. Native <select>s pushed
// straight into the URL's search params, so the server-rendered page stays
// the single source of truth (same filters the old pill row drove).
export function UsersFilters({
  role,
  status,
  query,
}: {
  role?: string;
  status?: string;
  query?: string;
}) {
  const router = useRouter();

  function apply(next: { role?: string; status?: string }) {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    const mergedRole = "role" in next ? next.role : role;
    const mergedStatus = "status" in next ? next.status : status;
    if (mergedRole) search.set("role", mergedRole);
    if (mergedStatus) search.set("status", mergedStatus);
    const qs = search.toString();
    router.push(`/admin/users${qs ? `?${qs}` : ""}`);
  }

  const selectClass =
    "rounded-md border border-admin-border bg-admin-sidebar px-3 py-1.5 text-[13px] font-semibold text-text outline-none focus:border-accent";

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-[13px] text-text-muted">
        Role:
        <select
          value={role ?? ""}
          onChange={(event) => apply({ role: event.target.value || undefined })}
          className={selectClass}
        >
          <option value="">All Roles</option>
          <option value="reader">Readers</option>
          <option value="writer">Writers</option>
          <option value="staff">Staff</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-[13px] text-text-muted">
        Status:
        <select
          value={status ?? ""}
          onChange={(event) => apply({ status: event.target.value || undefined })}
          className={selectClass}
        >
          <option value="">Any Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </label>
      {query && (
        <span className="text-[13px] text-text-muted">
          Searching &ldquo;{query}&rdquo;{" "}
          <button
            type="button"
            onClick={() => {
              const search = new URLSearchParams();
              if (role) search.set("role", role);
              if (status) search.set("status", status);
              const qs = search.toString();
              router.push(`/admin/users${qs ? `?${qs}` : ""}`);
            }}
            className="font-semibold text-accent hover:text-accent-hover"
          >
            Clear
          </button>
        </span>
      )}
    </div>
  );
}
