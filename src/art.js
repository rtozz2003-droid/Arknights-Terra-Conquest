const paths={
  hanger:'M10 6a2.5 2.5 0 1 1 3.4 2.3L12 9v2l10 6v2H2v-2l10-6',
  shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2.3 0 4-2 5-3.5m4-5C15.5 7 17 6 19 6h2m-3-3 3 3-3 3',
  sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  full:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  book:'M2.5 5Q8 3 12 6q4-3 9.5-1v14Q16 17 12 20q-4-3-9.5-1zM12 6v14M6 9h3m-3 4h3',
  map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
  deck:'M4 16 1.5 6l8-2m-3 15L6 4h8m-4 3 10-2 2.5 14L12 21z M15 11l3 1-2 3z',
  ...(import.meta.soloBuild?{}:{online:'M12 3l4 2v5l-4 2-4-2V5zM8 8 2 11v7l5 3 5-3v-6m4-4 6 3v7l-5 3-5-3M2 11l5 3 5-2 5 2 5-3M7 14v7m10-7v7'}),
  arrow:'M8 5l7 7-7 7',go:'M4 4l8 8-8 8m9-16 8 8-8 8',
  close:'M5 5l14 14M5 19 19 5',back:'M10 4l-8 8 8 8m-8-8h20',
  tool:'M4 20h5L21 8l-5-5L4 15z M13 6l5 5M4 15l5 5',
  center:'M3 12h5m8 0h5M12 3v5m0 8v5M5 12a7 7 0 1 1 0 .1',
  menu:'M3 6h18M3 12h18M3 18h18',
  stats:'M5 20V10h4v10zm5 0V4h4v16zm5 0V8h4v12z',
  check:'M4 12l6 6L21 5',plus:'M3 12h18M12 3v18',minus:'M3 12h18',
  flip:'M4 10q2-8 11-6l4 3m0-5v5h-5M20 14q-2 8-11 6l-4-3m0 5v-5h5',
  tower:'M3 21h18M6 21l2-11h8l2 11M5 10l-2-7h4l1 3h2l1-3h2l1 3h2l1-3h4l-2 7zM11 21v-5h2v5',
  bolt:'M15 2 5 14h6l-1 8 9-13h-6z',
  gem:'M4 14l6-12 5 5-3 12zM13 20l6-12 2 6-5 7z',
  wait:'M5 3h14M5 21h14M7 3v5l9 8v5M17 3v5l-9 8v5',
  user:'M8 8a4 4 0 1 1 8 0 4 4 0 1 1-8 0M4 21v-3q0-4 8-4t8 4v3z'
}
export const icon=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>'
const seals=[
  'M3 4 20 22 18 6 24 1 30 6 28 22 45 4 41 23 32 32 36 18 26 34 24 47 22 34 12 18 16 32 7 23Z M22 10 24 22 26 10 24 7Z',
  'M3 8 16 12 24 3 32 12 45 8 39 20 45 18 38 30 32 27 36 37 24 45 12 37 16 27 10 30 3 18 9 20Z M13 17 20 26 24 18 28 26 35 17 27 20 24 12 21 20Z M19 32 24 39 29 32Z',
  'M23 3 30 8 45 7 38 16 30 17 39 19 34 24 27 23 33 29 23 42 9 45 18 33 18 24 9 30 4 24 14 13 13 5 19 9Z M14 18 22 15 17 15Z M22 34 28 27 22 23Z',
  'M24 2 30 13 45 13 34 23 39 38 24 29 9 38 14 23 3 13 18 13Z M24 10 21 18 12 17 19 22 16 29 24 24 32 29 29 22 36 17 27 18Z M3 26 8 38 24 45 40 38 45 26 45 38 24 48 3 38Z',
  'M24 2Q40 21 30 30L40 22 45 8Q49 31 31 35 22 38 24 47 17 37 22 29 31 16 24 2 M18 6Q26 17 17 27 11 36 17 43 3 38 4 24L9 29Q9 20 18 6 M30 45Q32 38 45 31 41 43 30 45'
]
export const crest=i=>'<svg class="seal" aria-hidden="true" viewBox="0 0 48 48" fill="currentColor"><path fill-rule="evenodd" d="'+seals[i]+'"/></svg>'
export const logo='<svg viewBox="0 0 60 50" class="logo"><path fill="#ffb43b" d="M30 1 38 16 27 36 22 24Z"/><path fill="#fff" d="M16 17 23 30 18 39 32 39 45 15 60 48H1ZM45 33 42 39 48 39Z" fill-rule="evenodd"/></svg>'
export const sky=`<svg viewBox="0 0 1600 900" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
<defs>
<linearGradient id="air" x2="0" y2="1">
  <stop stop-color="#2364a3"/><stop offset=".126" stop-color="#66b1db"/><stop offset=".259" stop-color="#c0e0e9"/><stop offset=".37" stop-color="#fff1cd"/>
</linearGradient>
<radialGradient id="glare"><stop stop-color="#fffce8"/><stop offset="1" stop-color="#ecf8ff" stop-opacity="0"/></radialGradient>
<linearGradient id="vapour" x2="0" y2="1"><stop stop-color="#fffffb"/><stop offset=".61" stop-color="#e8f6ff"/><stop offset="1" stop-color="#b2d2e4"/></linearGradient>
<g id="bank">
  <path fill="#b4d2e6" d="M-25 117L31 93 94 85 122 53 150 39 195 47 216 33 228 11 249 5 261-7 305 0 344 33 352 54 382 51 424 66 442 82 479 89 502 102 583 106 503 119 389 116 337 125 188 114Z"/>
  <path fill="url(#vapour)" d="M3 102L39 86 67 89 87 68 113 64 137 38 159 32 183 37 195 46 209 32 226 28 233 6 251 3 267-12 297-8 324 9 329 23 345 32 347 52 372 46 400 48 419 67 428 68 439 82 469 82 484 93 527 101 413 101 381 95 264 99 125 93Z"/>
  <path fill="#fffefa" d="M226 29L233 5 249 2 264-12 298-9 324 10 328 23 345 32 349 51 331 43 315 25 293 28 272 12 252 18 246 14Z M96 76L123 44 155 31 181 36 195 46 174 50 160 43 142 45 130 62Z M367 49L402 46 425 68 439 72 447 81 423 78 397 58Z"/>
  <path fill="#9cbfda" opacity=".48" d="M33 104L103 82 123 87 171 75 225 81 275 61 318 62 380 91 349 97 301 84 276 95 183 110 124 102Z"/>
  <path fill="#f4fbff" opacity=".83" d="M-47 116L95 101 229 109 94 109Z M377 90L402 88 432 99 554 105 482 110 368 101Z"/>
</g>
</defs>
<path fill="url(#air)" d="M0 0H1600V900H0Z"/>
<ellipse fill="url(#glare)" cx="1424" cy="80" rx="568" ry="413"/>
<g fill="#edfaff" opacity=".42">
  <path d="M213 81L477 22 695 1 506 31 433 53Z M659 53L942 3 1213 0 1006 14Z M1037 104L1293 75 1457 82 1262 85Z M680 97L769 78 855 84Z"/>
  <path d="M864 163L969 143 1052 148 1169 126 1296 137 1082 147Z"/>
</g>
<use href="#bank" transform="translate(210 42) scale(1.05 .96)"/>
<use href="#bank" transform="translate(896 31) scale(.49 .38)" opacity=".86"/>
<use href="#bank" transform="translate(1107 111) scale(.72 .52)" opacity=".67"/>
<use href="#bank" transform="translate(1723 11) scale(-1.08 1.06)"/>
<use href="#bank" transform="translate(384 177) scale(.54 .41)" opacity=".86"/>
<use href="#bank" transform="translate(1002 139) scale(-.62 .48)" opacity=".83"/>
<use href="#bank" transform="translate(1537 147) scale(-.57 .58)"/>
<path fill="#abc8d1" d="M0 223L205 175 451 193 581 169 686 171 768 198 913 174 1003 184 1031 177 1132 213 1337 163 1420 162 1496 172 1600 137V900H0Z"/>
<path fill="#83a7ae" d="M0 182L190 173 413 234 502 211 616 216 697 184 811 218 932 211 966 223 1165 221 1396 172 1451 182 1600 166V900H0Z"/>
<path fill="#739694" d="M0 237L214 190 391 219 493 217 615 232 752 216 906 230 1031 203 1110 217 1247 211 1320 247 1383 205 1468 214 1600 189V900H0Z"/>
<path fill="#afc19b" d="M116 300L559 272 672 241 716 247 948 263 1168 237 1253 259 1463 224 1543 229 1600 192V900H0Z"/>
<g fill="#4b667b" opacity=".87"><path d="M849 103l18 5 11-7-10 11Z M887 78l19 5 9-7-9 11Z M918 96l10 3 8-6-8 9Z M1341 118l17 3 16-8-16 12Z"/></g>
</svg>`
