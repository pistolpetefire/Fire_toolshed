// Discipline groups for the home page category buttons (Life Safety, Fire Alarm, ...).
// A tool belongs to a group if it has one of the group's disciplines or is listed by id.
// Used by directory/build.mjs (buttons) and directory/search.mjs (filtering).
export const GROUPS = [
  {
    id: 'life-safety',
    label: 'Life Safety',
    disciplines: ['Life safety', 'Occupants, egress & evacuation', 'Smoke control & egress', 'Smoke control & exhaust', 'Atrium & smoke control', 'Fire resistance & barriers'],
    ids: ['concrete-fire-rating'],
  },
  {
    id: 'fire-alarm',
    label: 'Fire Alarm',
    disciplines: ['Fire alarm & notification'],
    ids: ['fire-systems-triggers'],
  },
  {
    id: 'fire-suppression',
    label: 'Fire Suppression',
    disciplines: ['Sprinklers, standpipes & hydraulics', 'Water supply, pumps & tanks', 'Water supply & hydraulics', 'Fire protection systems', 'Portable fire extinguishers'],
    ids: ['fire-systems-triggers'],
  },
  {
    id: 'hazardous-materials',
    label: 'Hazardous Materials',
    disciplines: ['Hazardous materials'],
    ids: ['ibc-ifc-hazard', 'maq-control-area', 'deflagration-vent'],
  },
]

export function groupById(id) {
  return GROUPS.find((g) => g.id === id) || null
}

export function inGroup(tool, id) {
  const g = groupById(id)
  if (!g) return true
  return g.ids.includes(tool.id) || (tool.disciplines || []).some((d) => g.disciplines.includes(d))
}
