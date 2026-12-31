import {bikeDrawing} from '../bike-art.js?v=visibility-20261231';
import {at, duck, edge, gleam, gradient, line, many, pip, rocks, sky, sparky, tower} from './scenery.js?v=visibility-20261231';

// The bike from the workbench has reached the end of the pier. Its little
// headlamp answers the same signal that the player sends in the last lab.
export function pierScene() {
  return `${sky('dusk',{horizon:229,moon:696,town:false})}
    <defs><linearGradient id="small-beam"><stop stop-color="#fff580"/><stop offset="1" stop-color="#fff7bb" stop-opacity="0"/></linearGradient></defs>
    ${tower(495,94,0.57)}${rocks(495,235,0.71)}
    <g opacity=".55" stroke="#d3d7ff" stroke-linecap="round" fill="none">
      <path d="M18 212q124-37 258-11t178-1q93-13 191 8t279-3" stroke-width="20"/>
      <path d="M365 233q99-10 176 1T860 232" stroke-width="9"/>
    </g>
    <g class="pip-bob">${pip(736,297,0.91,true)}</g>
    <g opacity=".32" fill="none" stroke="#e5efff" stroke-linecap="round">
      <path d="M565 279q53-23 123-9t195-2M533 294q123-11 251-2t213-12" stroke-width="16"/>
      <path d="M-10 87q92-19 160-11t179-9M359 142h83m-32 8h67M585 180q79-10 149 2t201-9" stroke-width="7"/>
    </g>
    <g ${line(5)}>
      <path d="M31 368h58v99H31Zm378 0h63v107h-63Z" fill="#74465c"/>
      <path d="M-148 306H413l115 49H-148Z" fill="#f4b170"/>
      <path d="M22 309v46m132-46 20 46m111-46 49 46m10-46 74 46M-19 333h477" stroke="#ae6452" fill="none" stroke-width="3"/>
      <rect x="-107" y="351" width="638" height="40" rx="6" fill="#ae6050"/>
      <path d="M-101 360h625" stroke="#ffd58a" stroke-width="9"/>
      ${many(6,i=>`<circle cx="${40+i*91}" cy="376" r="4" fill="#9cc6e3"/>`)}
      <path d="M440 329v-72h42v72q-20 13-42 0Z" fill="#b26851"/>
      <ellipse cx="461" cy="257" rx="21" ry="7" fill="#ffcf80"/>
      <path d="M438 273q19 8 45 0m-45 9q20 8 45 0" fill="none" stroke="#ffdda0" stroke-width="7"/>
    </g>
    <g ${line(5)}>
      <path d="M207 191q51 4 45 34l-21 91M255 184l32 49-40 67" stroke-width="23" fill="none"/>
      <path d="M207 191q51 4 45 34l-21 91M255 184l32 49-40 67" stroke="#d9f4ff" stroke-width="13" fill="none"/>
      <path d="M216 324v-11q6-12 21-5l19 9v7ZM236 304v-10q5-14 24-4l14 9v7Z" fill="#ffa522"/>
      <path d="M224 149q-16-3-39-22l-33 4 9 9-6 8 22-6q25 19 50 17" fill="#ff8a34"/>
    </g>
    ${sparky(232,191,1.52)}
    ${at(-98,-14,0.83,bikeDrawing())}
    <g ${line(5)}>
      <path d="M260 157q13 25 29 15l32-8" stroke-width="23" fill="none"/>
      <path d="M260 157q13 25 29 15l32-8" stroke="#edfbff" stroke-width="13" fill="none"/>
      <circle cx="321" cy="164" r="13" fill="#238ff7"/>
      <path d="M339 169h17v18" stroke-width="10" fill="none"/>
      <rect x="344" y="146" width="39" height="34" rx="10" fill="#114579"/>
      <rect x="372" y="141" width="17" height="44" rx="7" fill="#fff7b3"/>
    </g>
    <g class="bay-hello bike-hello">
      <path d="M387 148l273-7v141L387 179Z" fill="url(#small-beam)" opacity=".55"/>
      <circle cx="388" cy="164" r="71" fill="url(#halo)"/>
      ${at(405,161,1.12,gleam)}
    </g>
    ${at(583,340,0.64,gleam)}${at(809,325,0.9,gleam)}${at(693,364,0.74,gleam)}`;
}

function print(i) {
  const y = 185 + Math.sin(0.9*i)*24;
  // The ninth little duck travels backwards.
  return at(172+i*68,y,1,`<g class="bay-print" fill="#9c603c">
    <path d="M-3 25Q-6 8-26-10q-6-8 3-7l14 6 5-19q3-7 7 1l6 17 14-9q8-4 4 6Q9 8 5 25q-4 10-8 0Z"/>
    <ellipse cx="-32" cy="-18" rx="3" ry="4"/><circle cx="18" cy="-29" r="3"/>
  </g>`,i===8?174:(i%2?17:-14));
}

export function letterScene() {
  return `<defs>${gradient('evening','#14265a','#3968ac')}${gradient('paper','#fffef2','#ffe6af')}</defs>
    <rect x="-150" y="-150" width="1200" height="740" fill="url(#evening)"/>
    ${many(32,i=>at(i*47%896,13+i*73%408,0.35+i%3*0.28,gleam))}
    <g transform="rotate(-3 450 210)" ${line(6)}>
      <path d="M75 83H837v312H75Z" fill="#4aa9df"/>
      <path d="M76 84l288 185-287 120m759-305L545 268l292 120" fill="#96dfff"/>
      <path d="M75 393l332-191q42-26 84 0l345 191Z" fill="#60bcef"/>
    </g>
    <g transform="rotate(2 450 210)">
      <rect x="100" y="48" width="700" height="332" rx="17" fill="#132957" opacity=".4"/>
      <rect x="100" y="36" width="700" height="332" rx="17" fill="url(#paper)" ${line(5)}/>
      <rect x="117" y="53" width="666" height="298" rx="10" stroke="#da8b5b" stroke-dasharray="15 11" stroke-width="4" fill="none"/>
      <text x="450" y="116" font-family="Fredoka,sans-serif" font-size="49" font-weight="600" fill="#764731" text-anchor="middle">To the light keeper</text>
      ${many(9,print)}
      <g fill="#995633" transform="rotate(-4 444 297)">
        <circle cx="333" cy="287" r="18"/><ellipse cx="401" cy="289" rx="20" ry="17"/>
        <path d="M463 273q60 5 98-2 41-6 34 15-3 15-58 16t-76 4q-28-10 2-33Z"/>
        <circle cx="317" cy="310" r="4"/><circle cx="421" cy="274" r="4"/>
        <path d="M486 309q47-4 71-2" stroke="#9c603c" stroke-width="5" stroke-linecap="round"/>
      </g>
    </g>
    ${at(790,323,1,`<g ${edge}><circle r="78" fill="#ed6643"/>
      <circle r="66" fill="#ffdf76"/><circle r="55" fill="#3b8ad5" stroke-dasharray="6 6"/></g>${duck(0,27,1.36)}`,-8)}
    ${at(93,47,1.36,gleam)}${at(846,217,1.6,gleam)}`;
}
