/* Crisp inline SVG vintage passport ink-seal generator for all 15 civilizations. */
window.PassportStamps = (() => {
  const ICONS = {
    pyramid:  '<polygon points="100,66 134,122 66,122" fill="currentColor" opacity="0.92"/><polygon points="100,66 134,122 100,122" fill="#fff" opacity="0.24"/><line x1="58" y1="126" x2="142" y2="126" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
    gear:     '<circle cx="100" cy="96" r="22" fill="none" stroke="currentColor" stroke-width="10" stroke-dasharray="10 7"/><circle cx="100" cy="96" r="10" fill="currentColor"/>',
    arch:     '<path d="M62,126 V94 A38,38 0 0 1 138,94 V126 H120 V96 A20,20 0 0 0 80,96 V126 Z" fill="currentColor"/>',
    katana:   '<path d="M64,124 Q102,96 136,68" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><line x1="72" y1="106" x2="88" y2="126" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
    sun:      '<circle cx="100" cy="96" r="16" fill="currentColor"/><g stroke="currentColor" stroke-width="5" stroke-linecap="round"><line x1="100" y1="62" x2="100" y2="73"/><line x1="100" y1="119" x2="100" y2="130"/><line x1="66" y1="96" x2="77" y2="96"/><line x1="123" y1="96" x2="134" y2="96"/><line x1="76" y1="72" x2="84" y2="80"/><line x1="116" y1="112" x2="124" y2="120"/><line x1="124" y1="72" x2="116" y2="80"/><line x1="84" y1="112" x2="76" y2="120"/></g>',
    gate:     '<rect x="64" y="74" width="18" height="52" fill="currentColor"/><rect x="118" y="74" width="18" height="52" fill="currentColor"/><path d="M82,126 V98 A18,18 0 0 1 118,98 V126 H109 V99 A9,9 0 0 0 91,99 V126 Z" fill="currentColor"/><rect x="60" y="68" width="80" height="8" rx="2" fill="currentColor"/>',
    ship:     '<path d="M58,108 Q100,132 142,108 L134,122 H66 Z" fill="currentColor"/><line x1="100" y1="66" x2="100" y2="112" stroke="currentColor" stroke-width="5"/><polygon points="100,69 126,96 100,104" fill="currentColor"/>',
    wall:     '<path d="M62,124 V82 H76 V92 H92 V82 H108 V92 H124 V82 H138 V124 Z" fill="currentColor"/><rect x="92" y="104" width="16" height="20" fill="#fff" opacity="0.5"/>',
    bath:     '<rect x="64" y="76" width="72" height="44" rx="6" fill="none" stroke="currentColor" stroke-width="6"/><path d="M72,96 Q86,86 100,96 T128,96" fill="none" stroke="currentColor" stroke-width="4.5"/><path d="M72,108 Q86,98 100,108 T128,108" fill="none" stroke="currentColor" stroke-width="4.5"/>',
    qanat:    '<path d="M60,118 L140,126" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><line x1="78" y1="74" x2="78" y2="116" stroke="currentColor" stroke-width="5"/><line x1="104" y1="78" x2="104" y2="120" stroke="currentColor" stroke-width="5"/><line x1="128" y1="84" x2="128" y2="122" stroke="currentColor" stroke-width="5"/><path d="M62,74 Q102,70 142,88" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="6 4"/>',
    bridge:   '<path d="M58,82 Q100,118 142,82" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M58,92 Q100,128 142,92" fill="none" stroke="currentColor" stroke-width="4"/><line x1="60" y1="78" x2="60" y2="118" stroke="currentColor" stroke-width="6"/><line x1="140" y1="78" x2="140" y2="118" stroke="currentColor" stroke-width="6"/>',
    star:     '<polygon points="100,64 109,88 134,96 109,104 100,128 91,104 66,96 91,88" fill="currentColor"/><circle cx="100" cy="96" r="6" fill="#fff"/>',
    mosque:   '<path d="M66,124 V88 L76,68 L86,88 V124 M90,124 V82 L100,60 L110,82 V124 M114,124 V88 L124,68 L134,88 V124" fill="currentColor"/><line x1="60" y1="98" x2="140" y2="98" stroke="#fff" stroke-width="3" opacity="0.7"/>',
    chinampa: '<rect x="64" y="96" width="72" height="18" rx="4" fill="currentColor"/><path d="M74,96 Q74,76 84,74 M100,96 V70 M126,96 Q126,76 116,74" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M60,122 Q80,114 100,122 T140,122" fill="none" stroke="currentColor" stroke-width="4"/>',
    type:     '<rect x="68" y="68" width="28" height="28" rx="4" fill="currentColor"/><rect x="104" y="68" width="28" height="28" rx="4" fill="currentColor" opacity="0.82"/><rect x="68" y="102" width="28" height="28" rx="4" fill="currentColor" opacity="0.82"/><rect x="104" y="102" width="28" height="28" rx="4" fill="currentColor"/>',
  };

  function safeId(str) {
    return String(str).replace(/[^a-z0-9]/gi, "");
  }

  function renderSVG(civ, uid = "s", tilted = true) {
    const id = `ap_${safeId(civ.id)}_${safeId(uid)}`;
    const tiltDeg = tilted ? (((civ.order * 7) % 13) - 6) : 0;
    const icon = ICONS[civ.stampSymbol] || ICONS.star;
    const eraText = String(civ.era).toUpperCase();
    const mottoText = String(civ.stampMotto || "VERIFIED").toUpperCase();

    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="color:${civ.color}; transform: rotate(${tiltDeg}deg);" role="img" aria-label="${civ.name} Passport Stamp">
      <defs>
        <path id="${id}_top" d="M 32,100 A 68,68 0 1,1 168,100" />
        <path id="${id}_bot" d="M 168,100 A 68,68 0 1,1 32,100" />
      </defs>
      <circle cx="100" cy="100" r="91" fill="${civ.color}" fill-opacity="0.11" stroke="${civ.color}" stroke-width="6" />
      <circle cx="100" cy="100" r="80" fill="none" stroke="${civ.color}" stroke-width="2.5" stroke-dasharray="6 4" />
      <circle cx="100" cy="100" r="54" fill="none" stroke="${civ.color}" stroke-width="2.5" />
      <text font-family="Fredoka, Nunito, sans-serif" font-size="13.5" font-weight="700" fill="${civ.color}" letter-spacing="1.8">
        <textPath href="#${id}_top" startOffset="50%" text-anchor="middle">ANCIENT PATHWAYS</textPath>
      </text>
      <text font-family="Fredoka, Nunito, sans-serif" font-size="13" font-weight="700" fill="${civ.color}" letter-spacing="1.6">
        <textPath href="#${id}_bot" startOffset="50%" text-anchor="middle">${eraText} • ${mottoText}</textPath>
      </text>
      ${icon}
      <text x="100" y="143" text-anchor="middle" font-family="Fredoka, Nunito, sans-serif" font-size="11.5" font-weight="800" fill="#182032">${civ.code}</text>
    </svg>`;
  }

  return { renderSVG };
})();
