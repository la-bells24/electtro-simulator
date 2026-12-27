// Line icons and original vector characters for the lab.
const paths = {
  book:'<path d="M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2Zm0 0v14"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  bench:'<path d="M14 6.5a5.5 5.5 0 0 0-6.9-4l3.6 3.6-3.6 3.6-3.6-3.6a5.5 5.5 0 0 0 6.7 7.1l7.6 7.6a2.4 2.4 0 0 0 3.4-3.4l-7.6-7.6a5 5 0 0 0 .4-3.3Z"/><path d="m13.8 8.3 4.1-4.1L21 3l-1 3.2-4.7 4.7M8 13l-5 5a2 2 0 0 0 3 3l5-5"/>',
  bike:'<circle cx="5.1" cy="15.75" r="4.05"/><circle cx="18.9" cy="15.75" r="4.05"/><path d="M5 16l4.3-8H16l-5 8H5Zm6 0L8 5M6 5h4m9 11-4-12h3.5q2 0 1 2"/>',
  challenge:'<path d="M6.5 3h11v4c0 4-2 7-5.5 7s-5.5-3-5.5-7V3ZM6 5H2v1c0 3 2 5 5 5m11-6h4v1c0 3-2 5-5 5m-5 3v4m-5 3h10l-2-3H9Z"/>',
  audio:'<path d="m11.3 4-6 5H2v6h3.4l6 5ZM15 8c2 2 2 6 0 8m3-11c4.5 4 4.5 10 0 14"/>',
  mute:'<path d="m11.3 4-6 5H2v6h3.4l6 5ZM16 9l6 6m-6 0 6-6"/>',
  help:'<path d="M7.5 7.5a4.5 4.5 0 1 1 7.2 3.6c-1.5 1-2.7 1.3-2.7 3.3" stroke-width="3"/><circle fill="currentColor" stroke="none" cx="12" cy="19.5" r="1.8"/>',
  next:'<path d="m9 5 7 7-7 7"/>', back:'<path d="m15 5-7 7 7 7"/>',
  down:'<path d="m6 9 6 6 6-6"/>', arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="3"/>',
  plus:'<path d="M4.5 12h15M12 4.5v15"/>',minus:'<path d="M4 12h16"/>',
  undo:'<path d="M8 4 3 9l5 5M4 9h10.5a5.5 5.5 0 0 1 .1 11H11"/>',
  redo:'<path d="m16 4 5 5-5 5M20 9H9.5A5.5 5.5 0 0 0 9.4 20H13"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3M6 6l.8 13q.1 2 2.2 2h6q2.1 0 2.2-2L18 6m-8 4 .4 7m3.6-7-.4 7"/>',
  parallel:'<path d="M1 12h3q2 0 2-2V7q0-2 2-2h2m4 0h2q2 0 2 2v10q0 2-2 2h-2m-4 0H8q-2 0-2-2v-7m12 2h5"/><circle cx="12" cy="5" r="2.3"/><circle cx="12" cy="19" r="2.3"/>',
  series:'<path d="M1 12h3m5 0h6m5 0h3"/><circle cx="6.5" cy="12" r="2.6"/><circle cx="17.5" cy="12" r="2.6"/>',
  wire:'<path d="M6 6h10a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10"/><circle cx="4" cy="6" r="2"/><circle cx="20" cy="18" r="2"/>',
  power:'<path d="M12 2v9M6 5.5a9 9 0 1 0 12 0" stroke-width="2.7"/>',
  bolt:'<path d="M14 1 3.8 14h7L10 23l10-14h-7Z" fill="currentColor" stroke-width="1.7"/>',
  current:'<path d="M1 12h4L9 4l5.8 16L19 12h4" stroke-width="2.7"/>',
  energy:'<path d="M2 13a10 10 0 1 1 20 0 9 9 0 0 1-2 6H4a9 9 0 0 1-2-6Z"/><path d="m12 14 5-5M6 12l1 .2m4-5 1-.1"/><circle cx="12" cy="14" r="1.5" fill="currentColor"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.15"/>',
  warning:'<path d="M10 4Q12 1 14 4l8 14q1 3-2 3H4q-3 0-2-3Z"/><path d="M12 9v4m0 3.5v.1"/>',
  reset:'<path d="M4 4v6h6m-6 0a8.5 8.5 0 1 1 .6 6"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  play:'<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  save:'<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z"/>',
  air:'<path d="M2 8h11a3 3 0 1 0-3-3M3 12h16a2.5 2.5 0 1 0-2.4-3M2 16h11a2.5 2.5 0 1 1-2.4 3"/>',
  tune:'<path d="M4 8h3m5 0h8M4 16h8m5 0h3"/><circle cx="9.5" cy="8" r="2.5"/><circle cx="14.5" cy="16" r="2.5"/>',
};
export function icon(name, size=22) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" stroke="currentColor" stroke-width="2.15" fill="none" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
}

export const star = `<svg class="star" aria-hidden="true" viewBox="0 0 40 40"><path fill="#ffb417" stroke="#a55713" stroke-width="2.5" d="M17.5 4q2.5-4.3 5 0l4 8.4 9.2 1.4q4.6 1.1 1 5l-6.3 6.5 1.4 9q.1 4-4 2.1L20 32l-8.3 4.4q-4.3 1.8-3.9-2.5l1.6-8.8-6.6-6.6q-3-3.8 1.5-4.8l9-1.3Z"/><path fill="#ffde47" d="m20 3 5 10.8 11.6 2-9 7.8-8 3.9-10 4L11 25l-8-9 11.7-2.2Z"/><path stroke="white" stroke-width="2.5" stroke-linecap="round" d="m19.8 8.5-2.3 5"/></svg>`;
export const boxIcon=`<svg aria-hidden="true" viewBox="0 0 64 54" width="32" height="29" stroke="#1b3356" stroke-width="3.5" stroke-linejoin="round">
 <path fill="#80a1c4" d="M19 16V8a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v8h-7v-6H26v6Z"/>
 <rect x="5" y="15" width="54" height="36" rx="6" fill="#ff623e"/>
 <path d="M6 41q6 3 14 3h29q7 0 9-3v4q0 5-5 5H10q-4 0-4-5Z" stroke="none" fill="#d93925"/>
 <path fill="#ff8853" d="M9 14h46q6 0 6 6v10H3V20q0-6 6-6Z"/>
 <path d="M10 21h21" stroke="white" stroke-linecap="round"/>
 <rect x="26" y="25" width="12" height="12" rx="2.5" fill="#ffcf45"/></svg>`;

export function buddy(face='happy') {
  const eyes=face==='win'?'<path d="M43 55q5-9 10-1m15 0q5-9 10-1" fill="none" stroke="#5ff4ff" stroke-width="4.5"/>':
   '<g fill="#65f7ff"><rect x="44" y="45" width="7.5" height="13" rx="4"/><rect x="69" y="45" width="7.5" height="13" rx="4"/></g>';
  return `<svg class="buddy" aria-hidden="true" viewBox="0 0 120 102" stroke-linejoin="round" stroke-linecap="round">
  <g stroke="#183557" stroke-width="3.6">
  <path fill="#91bafe" d="M31 99q2-27 28-27t30 27"/>
  <path fill="#fff" d="M37 99q4-24 23-24t23 24"/>
  <path fill="#ffb91e" stroke-width="2.4" d="M57 84h9l-4 6h5l-11 10 2-7h-6Z"/>
  <g transform="rotate(-7 60 53)">
  <path stroke-width="4.4" d="M60 26V12"/>
  <circle cx="60" cy="10" r="7" fill="#ff9d1b"/>
  <circle cx="58" cy="7.4" r="2" fill="white" stroke="none"/>
  <rect x="10" y="42" width="100" height="29" rx="10" fill="#1387f2"/>
  <rect x="21" y="22" width="78" height="60" rx="24" fill="#afdbff"/>
  <rect x="23" y="24" width="74" height="52" rx="21" fill="#fff" stroke="none"/>
  <rect x="30" y="32" width="60" height="38" rx="16" fill="#203654"/>
  <path fill="#335178" d="M33 55q-3-21 15-21h24q11 0 14 10Q66 38 33 55Z" stroke="none"/>
  ${eyes}
  <path d="${face==='sad'?'M55 62q5-7 10 0':'M55 58q5 7 10 0'}" stroke="#8df7ff" stroke-width="3" fill="none"/>
  <path d="M38 59h4m36 0h4" stroke="#ff8283" stroke-width="3.8"/>
  </g>
  <g transform="rotate(21 97 79)">
  <path fill="#208bff" d="M84 86q13-20 21-12t-9 21Z"/>
  <path fill="white" d="M91 76c-7-3-3-10 0-10l2-7q3-6 6 0l3-7q6-4 5 4 5-5 7 1v5q5-1 4 5-2 13-16 14Z"/>
  </g>
  </g>
  <path d="m11 12 2.8 7L21 22l-7.2 3-2.8 7-3-7-7-3 7-3Zm93 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#ffb10c"/></svg>`;
}
