/** A data table that scrolls sideways on its own, so the page does not (PRD-02 R4). */
export function DataTable({ caption, empty, children }: { caption: string; empty?: string | false; children: React.ReactNode }) {
  if (empty) return <p>{empty}</p>;
  return (
    <div role="region" aria-label={caption} tabIndex={0} style={{ overflowX: 'auto' }}>
      <table>
        <caption>{caption}</caption>
        {children}
      </table>
    </div>
  );
}
