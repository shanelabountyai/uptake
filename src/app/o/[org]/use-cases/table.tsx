/** A data table that scrolls sideways on its own, so the page does not (PRD-02 R4). */
export function DataTable({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={caption} tabIndex={0} style={{ overflowX: 'auto' }}>
      <table>
        <caption>{caption}</caption>
        {children}
      </table>
    </div>
  );
}
