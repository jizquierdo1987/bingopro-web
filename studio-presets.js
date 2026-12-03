(function () {
  const PRESET_LIST = [
    { key: 'classic_gold',   label: '🏆 Clásico Dorado (Título + Premios)',   cls: 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25' },
    { key: 'royal_blue',     label: '🎱 Azul Corporativo Moderno',            cls: 'bg-blue-500/15 border-blue-500/30 text-blue-300 hover:bg-blue-500/25' },
    { key: 'emerald_school', label: '🏫 Escolar / Benéfico Limpio',           cls: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25' },
    { key: 'neon_night',     label: '🎉 Fiesta Neón / Nocturno',              cls: 'bg-fuchsia-500/15 border-fuchsia-500/30 text-fuchsia-300 hover:bg-fuchsia-500/25' },
    { key: 'festive_red',    label: '🎁 Especial Festivo (Rojo y Oro)',       cls: 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25' },
    { key: 'serie_90',       label: '🎟️ Serie 90 Bolas (Cabecera Compacta)', cls: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/25' }
  ];

  function apply(canvas, W, H, tplKey) {
    if (!canvas) return '#ffffff';
    canvas.getObjects().filter(o => !o.isBingoGuide).forEach(o => canvas.remove(o));

    // Plantilla especial para Serie 90 (cabecera compacta para aprovechar 6 cartones por hoja)
    if (tplKey === 'serie_90') {
      const bg = '#f8fafc';
      canvas.setBackgroundColor(bg, () => {});
      canvas.add(new fabric.Rect({
        left: W * 0.02, top: H * 0.015, width: W * 0.96, height: H * 0.97,
        fill: 'transparent', stroke: '#0284c7', strokeWidth: 3, rx: 10, ry: 10
      }));
      canvas.add(new fabric.Rect({
        left: W * 0.04, top: H * 0.028, width: W * 0.92, height: H * 0.068,
        fill: '#0f172a', rx: 8, ry: 8
      }));
      canvas.add(new fabric.IText('SERIE OFICIAL 90 BOLAS · 6 CARTONES', {
        left: W * 0.5, top: H * 0.062, originX: 'center', originY: 'center',
        fontSize: Math.round(W * 0.044), fontFamily: 'Impact, Arial Black, sans-serif',
        fontWeight: '900', fill: '#38bdf8', textAlign: 'center'
      }));
      canvas.add(new fabric.Rect({
        left: W * 0.04, top: H * 0.915, width: W * 0.92, height: H * 0.052,
        fill: '#0284c7', rx: 8, ry: 8
      }));
      canvas.add(new fabric.IText('1 LÍNEA: $100  ·  2 LÍNEAS: $250  ·  BINGO LLENO: $800', {
        left: W * 0.5, top: H * 0.941, originX: 'center', originY: 'center',
        fontSize: Math.round(W * 0.029), fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '900', fill: '#ffffff', textAlign: 'center'
      }));
      return bg;
    }

    const themes = {
      classic_gold:   { bg: '#fffbeb', hdr: '#b45309', accent: '#f59e0b', pill: '#dc2626', sub: '#fef3c7', title: 'GRAN BINGO FAMILIAR' },
      royal_blue:     { bg: '#eff6ff', hdr: '#1e3a8a', accent: '#2563eb', pill: '#0284c7', sub: '#dbeafe', title: 'BINGO PRO OFICIAL' },
      emerald_school: { bg: '#ecfdf5', hdr: '#065f46', accent: '#10b981', pill: '#059669', sub: '#d1fae5', title: 'BINGO BENÉFICO ESCOLAR' },
      neon_night:     { bg: '#0f172a', hdr: '#6d28d9', accent: '#d946ef', pill: '#ec4899', sub: '#f5d0fe', title: 'NOCHE DE BINGO VIP' },
      festive_red:    { bg: '#fef2f2', hdr: '#991b1b', accent: '#eab308', pill: '#b45309', sub: '#fef08a', title: 'GRAN BINGO FESTIVO' }
    };
    const t = themes[tplKey] || themes.classic_gold;

    canvas.setBackgroundColor(t.bg, () => {});

    // Marco exterior
    canvas.add(new fabric.Rect({
      left: W * 0.025, top: H * 0.02, width: W * 0.95, height: H * 0.96,
      fill: 'transparent', stroke: t.accent, strokeWidth: 4, rx: 14, ry: 14
    }));

    // Banner superior
    canvas.add(new fabric.Rect({
      left: W * 0.05, top: H * 0.04, width: W * 0.9, height: H * 0.13,
      fill: t.hdr, rx: 12, ry: 12
    }));

    // Título editable
    canvas.add(new fabric.IText(t.title, {
      left: W * 0.5, top: H * 0.085, originX: 'center', originY: 'center',
      fontSize: Math.round(W * 0.062), fontFamily: 'Impact, Arial Black, sans-serif',
      fontWeight: '900', fill: '#ffffff', textAlign: 'center'
    }));

    // Subtítulo fecha / hora
    canvas.add(new fabric.IText('Sábado 19:00 · Transmisión en Vivo', {
      left: W * 0.5, top: H * 0.138, originX: 'center', originY: 'center',
      fontSize: Math.round(W * 0.032), fontFamily: 'Inter, Arial, sans-serif',
      fontWeight: '700', fill: t.sub, textAlign: 'center'
    }));

    // 3 insignias de premios inferiores
    const prizes = ['1er JUEGO\n$200', '2do JUEGO\n$500', 'LLENO\n$1,000'];
    const pW = W * 0.27;
    const pH = H * 0.08;
    const gap = W * 0.035;
    const startX = (W - (pW * 3 + gap * 2)) / 2;
    const pY = H * 0.87;

    prizes.forEach((txt, i) => {
      const rx = startX + i * (pW + gap);
      canvas.add(new fabric.Rect({
        left: rx, top: pY, width: pW, height: pH,
        fill: i === 2 ? t.hdr : t.pill, rx: 10, ry: 10
      }));
      canvas.add(new fabric.IText(txt, {
        left: rx + pW / 2, top: pY + pH / 2, originX: 'center', originY: 'center',
        fontSize: Math.round(W * 0.029), fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: '900', fill: '#ffffff', textAlign: 'center', lineHeight: 1.1
      }));
    });

    return t.bg;
  }

  window.BingoStudioPresets = { list: PRESET_LIST, apply };
})();