export type TrailerOptionSource = {
  id: string;
  trailerNumber?: string;
  number?: string;
  type?: string;
  status?: string;
  assignedTruckId?: string;
};

/** New loads: available/in_use only. Editing keeps the assigned trailer. */
export function buildTrailerPickerOptions(
  trailers: TrailerOptionSource[],
  selectedId?: string
): Array<{ id: string; label: string }> {
  return (trailers || [])
    .filter(t => t.status === 'available' || t.status === 'in_use' || (!!selectedId && t.id === selectedId))
    .map(t => {
      const number = t.trailerNumber || t.number || t.id;
      const type = (t.type || 'trailer').replace(/_/g, ' ');
      const assigned = t.assignedTruckId ? ' (Assigned)' : '';
      let suffix = '';
      if (selectedId && t.id === selectedId && t.status !== 'available' && t.status !== 'in_use') {
        suffix = ` (${t.status === 'inactive' ? 'inactive' : t.status})`;
      }
      return { id: t.id, label: `${number} - ${type}${assigned}${suffix}` };
    });
}
