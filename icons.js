// Eigene Symbole (24x24)
(() => {
  const s = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  window.ICONS = {
    book: s('<path d="M12 6.500C10 4.800 7 4.500 3 5v13.500c4-.5 7-.2 9 1.500 2-1.7 5-2 9-1.500V5c-4-.5-7-.2-9 1.500z" fill="currentColor" fill-opacity=".2"/><path d="M12 6.500V20"/>'),
    logo: s('<circle cx="11" cy="13" r="8.5"/><path d="M2.5 13h17M11 4.5c-5 5-5 12 0 17 5-5 5-12 0-17"/><path d="M17 9V2l5 2-5 2" fill="currentColor"/>'),
    flag: s('<path d="M5 21V4"/><path d="M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0z" fill="currentColor" fill-opacity=".25"/>'),
    pin: s('<path d="M12 21.5S5 15 5 9.8a7 7 0 0 1 14 0C19 15 12 21.5 12 21.5z" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="9.8" r="2.4"/>'),
    list: s('<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3 6l1.500 1.500L7 4.800M3 12l1.500 1.500L7 10.800M3 18l1.500 1.500L7 16.800"/>'),
    shape: s('<path d="M4 8l5-4 4 3 6-1 1 7-5 2-1 5-5-3-4-1 1-4z" fill="currentColor" fill-opacity=".25"/><path d="M10 10.200a2 2 0 1 1 2.600 1.900c-.6.2-.6.600-.6 1.200M12 15.800v.1"/>'),
    compass: s('<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z" fill="currentColor" fill-opacity=".35"/>'),
    chart: s('<path d="M4 20h16"/><path d="M7 16v-4M12 16V6M17 16V9" stroke-width="3"/>'),
    back: s('<path d="M15 5l-7 7 7 7"/>'),
    check: s('<path d="M4 12.500l5 5L20 6.500"/>'),
    cross: s('<path d="M6 6l12 12M18 6L6 18"/>'),
    bulb: s('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5.9 1.200.9 2.100h5.2c0-.9.3-1.6.9-2.1A6 6 0 0 0 12 3z"/>'),
    world: s('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18"/>'),
    cup: s('<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor" fill-opacity=".25"/><path d="M7 6H4c0 3 1.500 4.500 3.500 4.500M17 6h3c0 3-1.500 4.500-3.500 4.500M12 14v4M8 20h8"/>'),
  };
})();
