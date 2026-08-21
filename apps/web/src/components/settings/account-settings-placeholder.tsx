export function AccountSettingsPlaceholder() {
  return (
    <div className="flex flex-col gap-6 rounded-card bg-input px-7 py-8">
      <div>
        <h1 className="text-lg font-semibold text-text">Account</h1>
        <p className="mt-1 text-[13px] text-text-muted">
          Email, password, and account security settings
        </p>
        <div className="mt-4 h-px bg-[#1E2837]" />
      </div>
      <p className="text-sm text-text-muted">Coming soon.</p>
    </div>
  );
}
