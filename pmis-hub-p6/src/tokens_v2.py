"""ADH PMIS – design tokens v2 'Tideline' (evolution of the P0 'ADH Deepwater' palette).
The ONLY place where colour literals live. Generates the five token blocks the kit expects
(:root light · [data-theme=dark] · prefers-color-scheme dark · .ui-paper · print).
Release 1.2: chart colours are earth tones (no blue / purple) – ink for actuals, stone for plan, copper for forecast,
and an 8-slot categorical set (spruce, ochre, brick, moss, copper, rose, olive, sand) validated with the dataviz
palette validator in both modes."""

BASE = {  # non-colour tokens (light :root only)
    'font-ui': '"Inter", "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif',
    'font-mono': '"JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace',
    'fs-11': '11px', 'fs-12': '12px', 'fs-13': '13px', 'fs-14': '14px', 'fs-16': '16px', 'fs-20': '20px', 'fs-24': '24px', 'fs-32': '32px',
    'fs-40': '40px', 'fs-56': 'clamp(44px, 4.6vw, 64px)',
    'lh-body': '1.5', 'lh-title': '1.2',
    'sp-1': '4px', 'sp-2': '8px', 'sp-3': '12px', 'sp-4': '16px', 'sp-5': '24px', 'sp-6': '32px', 'sp-7': '48px',
    'r-ctl': '10px', 'r-card': '18px', 'r-lg': '24px', 'r-xl': '28px', 'r-pill': '999px',
    'sidebar-w': '248px', 'rail-w': '72px', 'topbar-h': '64px', 'content-max': '1480px', 'gap': '20px',
    'ctl-h': '40px', 'row-h': '38px', 'tap': '40px',
    # motion (Emil Kowalski curves): strong ease-out for UI, ease-in-out for on-screen movement, iOS drawer curve
    'ease': 'cubic-bezier(.23, 1, .32, 1)', 'ease-out': 'cubic-bezier(.23, 1, .32, 1)',
    'ease-in-out': 'cubic-bezier(.77, 0, .175, 1)', 'ease-drawer': 'cubic-bezier(.32, .72, 0, 1)',
    'dur': '160ms', 'dur-press': '140ms', 'dur-pop': '180ms', 'dur-ovl': '240ms', 'dur-drawer': '320ms',
    'focus-ring': '0 0 0 3px color-mix(in srgb, var(--primary) 32%, transparent)',
}

LIGHT = {
    'color-scheme': 'light',
    'bg': '#ECE8E1', 'surface': '#FFFFFF', 'surface-2': '#F5F2EC', 'surface-3': '#FAF8F4', 'border': '#E2DBD0',
    'text': '#13252E', 'text-2': '#566570',
    'primary': '#13586F', 'primary-hover': '#0E4A5E', 'primary-soft': '#E1ECEF',
    'secondary': '#2E7C72', 'accent': '#C8682C', 'accent-ink': '#9C4A17', 'accent-soft': '#F7E7DA',
    'ok': '#2B7250', 'ok-soft': '#E3EFE7', 'warn': '#8A5D10', 'warn-soft': '#F5EBD8', 'crit': '#B3423A', 'crit-soft': '#F6E4E1',
    'neutral': '#64717A', 'on-primary': '#FFFFFF',
    # semantic series: plan = stone (3.6:1), actual = ink, forecast/EAC = copper, EV = moss, AC = umber
    'chart-pv': '#8E8578', 'chart-pv-soft': '#DCD5CB', 'chart-actual': '#26353C', 'chart-ev': '#5E8A3A', 'chart-ac': '#8A5A3E', 'chart-eac': '#C0661F', 'chart-baseline': '#D3CCC1',
    # categorical – validated (dataviz validate_palette.js, light, surface #FFFFFF): L band ✓, chroma ≥ .10 ✓, adjacent CVD ΔE ≥ 10.4 ✓,
    # normal ≥ 16.4 ✓; contrast WARN for ochre/moss/rose/sand (2.2–2.8:1) → every chart has a legend, tooltip and data table
    'cat-1': '#118E75', 'cat-2': '#C49231', 'cat-3': '#923C2D', 'cat-4': '#84AA5B', 'cat-5': '#B4651A', 'cat-6': '#E08A90', 'cat-7': '#4E610E', 'cat-8': '#C3AE57',
    # diverging variance scale (behind = brick, ahead = spruce, grey midpoint) – poles CVD ΔE 9.7 (deutan), normal 23.4; text on every step ≥ 4.7:1
    'dv-n4': '#8C2F22', 'dv-n3': '#B4462F', 'dv-n2': '#E49A86', 'dv-n1': '#F5DBD3', 'dv-0': '#EEEAE3',
    'dv-p1': '#D3EBE3', 'dv-p2': '#8FD0BD', 'dv-p3': '#0E8270', 'dv-p4': '#0B5E50', 'dv-t3': '#FFFFFF', 'dv-t4': '#FFFFFF',
    'hairline': 'rgba(19, 37, 46, .07)',
    'shadow-card': '0 1px 2px rgba(19, 37, 46, .04), 0 10px 28px -12px rgba(19, 37, 46, .14)',
    'shadow-raise': '0 2px 4px rgba(19, 37, 46, .05), 0 18px 40px -14px rgba(19, 37, 46, .22)',
    'shadow-pop': '0 10px 30px -8px rgba(19, 37, 46, .20), 0 30px 70px -20px rgba(19, 37, 46, .25)',
    'shadow-press': 'inset 0 1px 2px rgba(19, 37, 46, .10)',
    'overlay': 'rgba(12, 24, 30, .40)',
    'topbar-bg': 'rgba(236, 232, 225, .80)',
    'glass': 'rgba(255, 255, 255, .62)', 'glass-strong': 'rgba(255, 255, 255, .82)', 'glass-line': 'rgba(255, 255, 255, .75)',
    'glass-shadow': '0 12px 32px -12px rgba(19, 37, 46, .30)',
    'nav-active': '#FFFFFF',
    # landing & hero scene – oil & gas construction site at first light ("Arunika" = first light of dawn)
    'sc-sky-1': '#F6EBDF', 'sc-sky-2': '#F1D6BF', 'sc-sky-3': '#E9C3A6',
    'sc-sun': '#EE9F64', 'sc-sun-glow': 'rgba(238, 159, 100, .30)', 'sc-star': 'rgba(255, 255, 255, 0)', 'sc-cloud': 'rgba(255, 250, 244, .62)',
    'sc-hill-1': '#E6CBB2', 'sc-hill-2': '#DCC0A4', 'sc-far': 'rgba(120, 100, 86, .28)', 'sc-far-lit': 'rgba(255, 214, 140, 0)', 'sc-steam': 'rgba(255, 255, 255, .75)',
    'sc-ground-1': '#E3D2BA', 'sc-ground-2': '#CDB695', 'sc-ground-line': 'rgba(120, 96, 66, .16)',
    'sc-road': '#ECE2D3', 'sc-road-line': 'rgba(120, 96, 66, .38)', 'sc-earth': '#86684A', 'sc-earth-line': 'rgba(40, 28, 18, .35)', 'sc-spoil': '#BC9D77',
    'sc-steel': '#33444D', 'sc-col': '#D6CFC3', 'sc-tank': '#EEE9E1', 'sc-tank-line': 'rgba(44, 60, 68, .22)', 'sc-tank-roof': '#E3DBCF',
    'sc-scaf': 'rgba(150, 92, 48, .62)', 'sc-scaf-board': 'rgba(176, 116, 64, .85)',
    'sc-equip': '#E58637', 'sc-equip-2': '#2B3A42', 'sc-track': '#28343B', 'sc-wheel': '#5D6C74', 'sc-glass': '#9CB2BB', 'sc-win': '#A8BBC3',
    'sc-pipe': '#8EA1AA', 'sc-pipe-ins': '#D9A24A', 'sc-pipeline': '#59707B', 'sc-pipe-end': '#7F949E', 'sc-pipe-hole': '#3D4F58',
    'sc-mod-1': '#C8C1B5', 'sc-mod-2': '#9DAEB6', 'sc-mod-3': '#E7E2DA', 'sc-line-soft': 'rgba(44, 60, 68, .35)',
    'sc-box-1': '#D9783A', 'sc-box-2': '#8FA3AC', 'sc-box-3': '#3C4E57', 'sc-box-line': 'rgba(20, 30, 36, .22)', 'sc-cabin': '#F4F0E9',
    'sc-vest': '#F08A2E', 'sc-hat': '#FFFFFF', 'sc-skin': '#C2946D', 'sc-legs': '#2C3C44', 'sc-cone': '#EE7D2E',
    'sc-flare': '#F0873A', 'sc-flare-core': '#FFD592', 'sc-flare-glow': 'rgba(240, 135, 58, .28)', 'sc-spark': '#FFE2A0',
    'sc-beacon': '#D9453A', 'sc-light': 'rgba(255, 214, 140, 0)', 'sc-beam': 'rgba(255, 226, 160, 0)',
    'land-1': '#F3EFE9', 'land-2': '#E7E0D5',
}

DARK = {
    'color-scheme': 'dark',
    'bg': '#0C161C', 'surface': '#131F27', 'surface-2': '#1A2A34', 'surface-3': '#16242D', 'border': '#263844',
    'text': '#E8EEF1', 'text-2': '#A0AFB7',
    'primary': '#5DA9C6', 'primary-hover': '#76BAD3', 'primary-soft': '#173440',
    'secondary': '#5BB0A2', 'accent': '#E08A50', 'accent-ink': '#EBA274', 'accent-soft': '#3A2617',
    'ok': '#62B58A', 'ok-soft': '#173326', 'warn': '#D8AA5C', 'warn-soft': '#392D18', 'crit': '#E27F73', 'crit-soft': '#3E2320',
    'neutral': '#93A3AC', 'on-primary': '#0C161C',
    'chart-pv': '#8C8478', 'chart-pv-soft': '#3A4446', 'chart-actual': '#EDE5D8', 'chart-ev': '#8DB25F', 'chart-ac': '#C98A68', 'chart-eac': '#E39550', 'chart-baseline': '#3A4650',
    # categorical – validated (dark, surface #131F27): L .48–.70 ✓, chroma ≥ .10 ✓, adjacent CVD ΔE ≥ 9.8 ✓, normal ≥ 16.5 ✓, contrast ≥ 3:1 ✓
    'cat-1': '#2B9E81', 'cat-2': '#C39432', 'cat-3': '#A75148', 'cat-4': '#779E4B', 'cat-5': '#A25A05', 'cat-6': '#D68184', 'cat-7': '#776E06', 'cat-8': '#B19C45',
    # diverging variance scale – poles CVD ΔE 9.3–9.9 (protan), normal ≥ 20.4 on #131F27; text on every step ≥ 4.9:1
    'dv-n4': '#E99A70', 'dv-n3': '#A8462F', 'dv-n2': '#6A3327', 'dv-n1': '#3E2723', 'dv-0': '#22303A',
    'dv-p1': '#173A37', 'dv-p2': '#1D5450', 'dv-p3': '#16716A', 'dv-p4': '#5BC2B5', 'dv-t3': '#E8EEF1', 'dv-t4': '#0C161C',
    'hairline': 'rgba(255, 255, 255, .06)',
    'shadow-card': '0 0 0 1px rgba(255, 255, 255, .035), 0 12px 30px -14px rgba(0, 0, 0, .60)',
    'shadow-raise': '0 0 0 1px rgba(255, 255, 255, .05), 0 20px 44px -16px rgba(0, 0, 0, .70)',
    'shadow-pop': '0 0 0 1px #263844, 0 24px 60px -12px rgba(0, 0, 0, .65)',
    'shadow-press': 'inset 0 1px 2px rgba(0, 0, 0, .40)',
    'overlay': 'rgba(3, 8, 11, .62)',
    'topbar-bg': 'rgba(12, 22, 28, .78)',
    'glass': 'rgba(19, 31, 39, .55)', 'glass-strong': 'rgba(19, 31, 39, .80)', 'glass-line': 'rgba(255, 255, 255, .10)',
    'glass-shadow': '0 12px 32px -12px rgba(0, 0, 0, .60)',
    'nav-active': '#1A2A34',
    # night scene: floodlit site, lit cabins and cabs, flare glow, stars, aviation beacons
    'sc-sky-1': '#08121A', 'sc-sky-2': '#122233', 'sc-sky-3': '#1E3043',
    'sc-sun': '#DCE6EA', 'sc-sun-glow': 'rgba(220, 230, 234, .10)', 'sc-star': 'rgba(255, 255, 255, .75)', 'sc-cloud': 'rgba(150, 172, 188, .10)',
    'sc-hill-1': '#142434', 'sc-hill-2': '#101D29', 'sc-far': 'rgba(4, 10, 14, .55)', 'sc-far-lit': 'rgba(255, 214, 140, .85)', 'sc-steam': 'rgba(170, 190, 202, .20)',
    'sc-ground-1': '#16232B', 'sc-ground-2': '#0B141A', 'sc-ground-line': 'rgba(160, 180, 190, .08)',
    'sc-road': '#1C2A33', 'sc-road-line': 'rgba(160, 180, 190, .26)', 'sc-earth': '#060C10', 'sc-earth-line': 'rgba(0, 0, 0, .40)', 'sc-spoil': '#22313A',
    'sc-steel': '#8597A1', 'sc-col': '#3A4A53', 'sc-tank': '#3C4C55', 'sc-tank-line': 'rgba(160, 180, 190, .18)', 'sc-tank-roof': '#34444D',
    'sc-scaf': 'rgba(176, 128, 86, .50)', 'sc-scaf-board': 'rgba(150, 108, 70, .75)',
    'sc-equip': '#C4703A', 'sc-equip-2': '#0B1216', 'sc-track': '#05080A', 'sc-wheel': '#2B373E', 'sc-glass': '#FFD68C', 'sc-win': '#FFD68C',
    'sc-pipe': '#5E727C', 'sc-pipe-ins': '#9C7636', 'sc-pipeline': '#4A5E68', 'sc-pipe-end': '#4F636D', 'sc-pipe-hole': '#0E171D',
    'sc-mod-1': '#3E505A', 'sc-mod-2': '#3A4C57', 'sc-mod-3': '#4C5D67', 'sc-line-soft': 'rgba(127, 148, 158, .30)',
    'sc-box-1': '#8C4E28', 'sc-box-2': '#3D515B', 'sc-box-3': '#1A262D', 'sc-box-line': 'rgba(0, 0, 0, .30)', 'sc-cabin': '#2E3D46',
    'sc-vest': '#E0802E', 'sc-hat': '#D9E1E5', 'sc-skin': '#8A6A52', 'sc-legs': '#0B1216', 'sc-cone': '#C9662A',
    'sc-flare': '#FF9447', 'sc-flare-core': '#FFE0A3', 'sc-flare-glow': 'rgba(255, 148, 71, .30)', 'sc-spark': '#FFF0C2',
    'sc-beacon': '#FF5A48', 'sc-light': 'rgba(255, 214, 140, .95)', 'sc-beam': 'rgba(255, 226, 160, .17)',
    'land-1': '#0E1A21', 'land-2': '#0A1419',
}


def block(sel, d, base=None):
    items = [('color-scheme', d['color-scheme'])] + [('--' + k, v) for k, v in d.items() if k != 'color-scheme']
    if base: items += [('--' + k, v) for k, v in base.items()]
    return sel + '{' + ';'.join('%s:%s' % kv for kv in items) + '}'


def css():
    light_sel = ':root,:root[data-theme="dark"],:root:not([data-theme="light"])'
    paper = dict(LIGHT)
    return (block(':root', LIGHT, BASE) +
            block(':root[data-theme="dark"]', DARK) +
            '@media (prefers-color-scheme:dark){' + block(':root:not([data-theme="light"])', DARK) + '}' +
            block('.ui-paper', paper).replace('.ui-paper{color-scheme:light;', '.ui-paper{color-scheme:light;color:var(--text);', 1) +
            '@media print{' + block(light_sel, LIGHT) + '}')


if __name__ == '__main__':
    c = css(); print(len(c), 'chars'); print(c[:400])
