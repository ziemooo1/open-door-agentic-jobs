// Einfache Strich-Icons (24×24, Strichfarbe = Textfarbe). Selbst gezeichnet.

const paths = {
  ort: '<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  zeit: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  schicht: '<path d="M4 15h16"/><path d="M7.5 15a4.5 4.5 0 0 1 9 0"/><path d="M12 5.5v2M5.6 8.6l1.4 1.4M18.4 8.6 17 10"/><path d="M6 19h12"/>',
  lohn: '<rect x="3" y="6.5" width="18" height="11" rx="1.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
  start: '<rect x="4" y="5.5" width="16" height="14" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m9.5 14.5 2 2 3.5-3.5"/>',
  uebernahme: '<path d="M4 12.5 9 17 20 6.5"/>',
  einsatz: '<rect x="3.5" y="7.5" width="17" height="12" rx="1.5"/><path d="M9 7.5V5.5h6v2"/><path d="M3.5 12.5h17"/>',
  zulage: '<path d="M12 4v16M4 12h16"/>',
  vertrag: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M9.5 12h6M9.5 15.5h6"/>',
  tarif: '<path d="M4 19.5h16"/><path d="M6.5 16.5v-5M11 16.5V8M15.5 16.5v-6.5M20 16.5V5"/>',
  geld: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 8.6A4 4 0 1 0 14.8 15.4"/><path d="M7.5 11h5M7.5 13.2h5"/>',
  person: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  suche: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  formular: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
  telefon: '<path d="M6.5 3.5h3l1.5 4-2 1.3a10 10 0 0 0 6.2 6.2l1.3-2 4 1.5v3a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
  hand: '<path d="M3.5 12.5 7 9l3 1 3-2.5 4 2.5 3.5 2.5"/><path d="M7 9v6l4 3.5 2-1.5 2 1.5 3-3"/>',
  pfeil: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};

export function icon(name, size = 24, label = "") {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${paths[name]}</svg>`;
}
