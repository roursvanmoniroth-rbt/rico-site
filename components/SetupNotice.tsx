export function SetupNotice() {
  return (
    <div className="mx-auto max-w-xl p-10 text-sm leading-6">
      <h1 className="mb-3 text-xl font-semibold">Setup needed</h1>
      <p>Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env.local</code>, fill in your Supabase URL and keys, run the SQL migrations, then restart the app. See README.md, section “Installation”.</p>
    </div>
  );
}
