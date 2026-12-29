export interface Option {
  id: string;
  name: string;
  archived: boolean;
}

export function selectable(options: Option[], currentId: string | null, currentName: string | null): Option[] {
  const offered = options.filter((option) => !option.archived || option.id === currentId);
  if (currentId === null || offered.some((option) => option.id === currentId)) {
    return offered;
  }
  return [...offered, { id: currentId, name: currentName ?? "", archived: false }];
}
