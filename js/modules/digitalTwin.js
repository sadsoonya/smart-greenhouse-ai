// =========================================================================
// MODULE: DIGITAL TWIN 24H ENGINE, REACTOR, OBJECTIVE CALC & DUAL CHART
// =========================================================================

let activeScenarioKey = 'rf_std';
let currentEvap = 1.0;
let currentHour = 9;
let currentChartSeries = 'elec';
let autoPlayTimer = null;
let simulated24h = [];

const inpDayElec = document.getElementById('inpDayElec');
const inpNightElec = document.getElementById('inpNightElec');
const inpWater = document.getElementById('inpWater');
const inpAmbientTemp = document.getElementById('inpAmbientTemp');
const twinHourRange = document.getElementById('twinHourRange');

function getParams() {
  const waterM3 = parseFloat(inpWater.value);
  const dayElec = parseFloat(inpDayElec.value);
  const nightElec = parseFloat(inpNightElec.value);
  const temp = parseFloat(inpAmbientTemp.value);
  const tempBoost = temp > 26 ? 1 + (temp - 26) * 0.045 : 1.0;
  const evap = +Math.max(currentEvap, tempBoost).toFixed(2);
  return { waterM3, waterL: waterM3 / 1000, dayElec, nightElec, temp, evap };
}

function run24HourModel(p) {
  let tomSoil = 69.5;
  let cucSoil = 76.8;
  let bufKwh = 58.0;
  const timeline = [];

  // Baseline hourly profiles summing to 1700 kWh and 10 000 L
  const baseElecH = [58, 56, 55, 55, 58, 66, 74, 80, 82, 78, 74, 70, 68, 69, 72, 76, 82, 86, 85, 80, 72, 66, 62, 56];
  const baseWaterH = [290, 280, 280, 290, 320, 380, 440, 480, 510, 520, 530, 540, 540, 530, 510, 480, 440, 410, 380, 350, 330, 310, 300, 260];

  for (let h = 0; h < 24; h++) {
    const isNight = h >= 23 || h < 7;
    const rateElec = isNight ? p.nightElec : p.dayElec;
    const solar = (h >= 6 && h <= 20) ? Math.max(0, 410 * Math.sin(Math.PI * (h - 6) / 14)) : 0;

    const tomWaterUrg = Math.min(1, (Math.max(0, 70.5 - tomSoil) / 14) * p.evap);
    const tomLightDef = (h >= 5 && h <= 22) ? Math.max(0, 450 - solar) : 0;
    const tomLightUrg = Math.min(1, tomLightDef / 450);
    const tomScore = +Math.min(100, (0.55 * tomWaterUrg + 0.45 * tomLightUrg) * 1.15 * 100).toFixed(1);

    const cucWaterUrg = Math.min(1, (Math.max(0, 77.5 - cucSoil) / 14) * p.evap);
    const cucLightDef = (h >= 5 && h <= 22) ? Math.max(0, 500 - solar) : 0;
    const cucLightUrg = Math.min(1, cucLightDef / 500);
    const cucScore = +Math.min(100, (0.55 * cucWaterUrg + 0.45 * cucLightUrg) * 1.25 * 100).toFixed(1);

    const grossWater = (252 + 138 * 0.5 * (tomWaterUrg + cucWaterUrg)) * p.evap;
    const shareTom = tomScore / Math.max(1, tomScore + cucScore);
    const irrTom = grossWater * shareTom;
    const irrCuc = grossWater * (1 - shareTom);

    const waterSaveValue = p.waterL * grossWater * 0.48;
    const condElecCost = rateElec * 8.2;
    let condMode = 0.0;
    if (p.temp >= 31 || waterSaveValue > condElecCost * 0.92) condMode = 0.85;
    else if (waterSaveValue > condElecCost * 0.40 || p.evap >= 1.2) condMode = 0.40;

    const recoveredL = grossWater * Math.min(0.62, condMode * 0.58);
    const freshWater = Math.max(0, grossWater - recoveredL);

    const lightFactor = (!isNight && rateElec > 9.0) ? 0.82 : 0.91;
    const suppTom = Math.round(tomLightDef * lightFactor);
    const suppCuc = Math.round(cucLightDef * lightFactor);

    const condKwh = 13.0 * Math.pow(condMode, 1.35);
    const lightKwh = (suppTom + suppCuc) * 0.042;
    const thermalDemand = Math.max(3.5, (23 - p.temp) * 1.2 + (isNight ? 6.5 : 2.0));

    let hpKwh = 0;
    if (isNight) {
      const charge = Math.min(12.0, 120.0 - bufKwh);
      bufKwh = +(bufKwh + charge).toFixed(1);
      hpKwh = (thermalDemand + charge) / 3.4;
    } else {
      const discharge = Math.min(bufKwh, thermalDemand * 0.72);
      bufKwh = +(bufKwh - discharge).toFixed(1);
      hpKwh = Math.max(0, thermalDemand - discharge) / 3.4;
    }

    const hybridElec = +(condKwh + lightKwh + hpKwh).toFixed(1);
    const baseElec = baseElecH[h];
    const baseWater = baseWaterH[h];

    tomSoil = +Math.max(61, Math.min(79, tomSoil - 1.45 * p.evap + irrTom * 0.012)).toFixed(1);
    cucSoil = +Math.max(68, Math.min(86, cucSoil - 1.65 * p.evap + irrCuc * 0.011)).toFixed(1);

    const hybridCost = +(freshWater * p.waterL + hybridElec * rateElec).toFixed(1);
    const baseCost = +(baseWater * p.waterL + baseElec * rateElec).toFixed(1);

    timeline.push({
      h,
      isNight,
      rateElec,
      tomScore,
      cucScore,
      tomSoil,
      cucSoil,
      condMode,
      bufKwh,
      bufPct: Math.round((bufKwh / 120) * 100),
      freshWater: Math.round(freshWater),
      baseWater,
      hybridElec,
      baseElec,
      hybridCost,
      baseCost
    });
  }
  return timeline;
}

function applyScenario(key) {
  activeScenarioKey = key;
  const sc = SCENARIO_CONFIGS[key];
  inpWater.value = sc.waterM3;
  inpDayElec.value = sc.dayElec;
  inpNightElec.value = sc.nightElec;
  inpAmbientTemp.value = sc.temp;
  currentEvap = sc.evap;

  document.querySelectorAll('.quick-pill, .sc-tile').forEach((el) => {
    el.classList.toggle('active', el.dataset.sc === key);
  });

  document.getElementById('isoScenarioBadge').textContent = `СЦЕНАРИЙ: ${sc.name.toUpperCase()}`;
  document.getElementById('isoFocusPriority').textContent = sc.priorityLabel;
  document.getElementById('balancerLabel').textContent = `Баланс: ${sc.elecWeight}% Электричество / ${sc.waterWeight}% Вода`;
  document.getElementById('balancerThumb').style.left = sc.waterWeight + '%';
  document.getElementById('balancerBehavior').textContent = sc.behavior;
  document.getElementById('twinScenarioNote').textContent = `Активный сценарий: ${sc.name}. ${sc.behavior}`;

  window.setAuroraScenarioSpeed(sc.flowSpeed);
  const anim1 = document.getElementById('animFlow1');
  const anim2 = document.getElementById('animFlow2');
  if (anim1) anim1.setAttribute('dur', (2.2 / sc.flowSpeed).toFixed(2) + 's');
  if (anim2) anim2.setAttribute('dur', (2.5 / sc.flowSpeed).toFixed(2) + 's');

  updateAllViews();
}

document.querySelectorAll('.quick-pill, .sc-tile').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyScenario(btn.dataset.sc);
    window.triggerPrismShockwave();
  });
});

// Isometric Reactor Interactive Clicks
document.getElementById('isoGh1Group').addEventListener('click', () => {
  const r = simulated24h[currentHour];
  document.getElementById('isoFocusTitle').textContent = 'GH-1 · Теплица Томатов (100 кг/сут)';
  document.getElementById('isoFocusClimate').textContent = `Почва: ${r.tomSoil}% · Score: ${r.tomScore}`;
  window.triggerPrismShockwave();
});

document.getElementById('isoGh2Group').addEventListener('click', () => {
  const r = simulated24h[currentHour];
  document.getElementById('isoFocusTitle').textContent = 'GH-2 · Теплица Огурцов (250 кг/сут)';
  document.getElementById('isoFocusClimate').textContent = `Почва: ${r.cucSoil}% · Score: ${r.cucScore}`;
  window.triggerPrismShockwave();
});

document.getElementById('isoCoreGroup').addEventListener('click', () => {
  const r = simulated24h[currentHour];
  document.getElementById('isoFocusTitle').textContent = 'Ядро конденсации и теплового буфера';
  document.getElementById('isoFocusClimate').textContent = `Режим: ${r.condMode.toFixed(2)} · Буфер: ${r.bufKwh} кВт·ч`;
  window.triggerPrismShockwave();
});

const calcWaterInput = document.getElementById('calcWaterInput');
const calcElecInput = document.getElementById('calcElecInput');
const calcYieldInput = document.getElementById('calcYieldInput');

function updateObjectiveCalculator() {
  const p = getParams();
  const wUsed = parseFloat(calcWaterInput.value);
  const eUsed = parseFloat(calcElecInput.value);
  const yAct = parseFloat(calcYieldInput.value);

  document.getElementById('calcWaterVal').textContent = wUsed.toLocaleString('ru-RU') + ' л';
  document.getElementById('calcElecVal').textContent = eUsed.toLocaleString('ru-RU') + ' кВт·ч';
  document.getElementById('calcYieldVal').textContent = yAct + ' кг';

  const avgElecRate = (p.dayElec * 16 + p.nightElec * 8) / 24;
  const costW = Math.round(wUsed * p.waterL);
  const costE = Math.round(eUsed * avgElecRate);
  const penaltyCost = Math.round(Math.max(0, 350 - yAct) * 180);
  const totalJ = costW + costE + penaltyCost;

  const baseJ = Math.round(10000 * p.waterL + 1700 * avgElecRate);
  const diff = baseJ - totalJ;

  document.getElementById('calcResWater').textContent = costW.toLocaleString('ru-RU') + ' ₽';
  document.getElementById('calcResElec').textContent = costE.toLocaleString('ru-RU') + ' ₽';
  document.getElementById('calcResPenalty').textContent = penaltyCost.toLocaleString('ru-RU') + ' ₽';
  document.getElementById('calcResTotal').textContent = totalJ.toLocaleString('ru-RU') + ' ₽';
  document.getElementById('calcResDelta').textContent = diff >= 0
    ? `Экономия: ${diff.toLocaleString('ru-RU')} ₽/сут`
    : `Перерасход: +${Math.abs(diff).toLocaleString('ru-RU')} ₽/сут`;
}

[calcWaterInput, calcElecInput, calcYieldInput].forEach((inp) => {
  inp.addEventListener('input', updateObjectiveCalculator);
});

// =========================================================================
// 5. DUAL-SERIES CHART WITH INTERACTIVE HOVER CROSSHAIR (SECTION 3)
// =========================================================================
function renderDualChart(rows, focusHour, seriesKey) {
  const svg = document.getElementById('dualChartSvg');
  const W = 760, H = 215, padL = 44, padR = 16, padT = 22, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const baseArr = rows.map((r) => seriesKey === 'elec' ? r.baseElec : seriesKey === 'water' ? r.baseWater : r.baseCost);
  const hybArr = rows.map((r) => seriesKey === 'elec' ? r.hybridElec : seriesKey === 'water' ? r.freshWater : r.hybridCost);
  const unit = seriesKey === 'elec' ? 'кВт·ч' : seriesKey === 'water' ? 'л' : '₽';
  const maxVal = Math.max(...baseArr, ...hybArr) * 1.12;

  const xPos = (i) => padL + (i / 23) * plotW;
  const yPos = (v) => padT + plotH - (v / maxVal) * plotH;

  const basePts = baseArr.map((v, i) => `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
  const hybPts = hybArr.map((v, i) => `${xPos(i).toFixed(1)},${yPos(v).toFixed(1)}`).join(' ');
  const areaPts = `${padL},${padT + plotH} ${hybPts} ${xPos(23).toFixed(1)},${padT + plotH}`;

  const cx = xPos(focusHour).toFixed(1);
  const cyHyb = yPos(hybArr[focusHour]).toFixed(1);
  const cyBase = yPos(baseArr[focusHour]).toFixed(1);
  const gTop = Math.round(maxVal * 0.85);
  const gMid = Math.round(maxVal * 0.5);

  const deltaPct = Math.round(((baseArr[focusHour] - hybArr[focusHour]) / Math.max(1, baseArr[focusHour])) * 100);
  document.getElementById('chartCrosshairTip').textContent =
    `${String(focusHour).padStart(2, '0')}:00 · Baseline: ${baseArr[focusHour]} ${unit} · Гибрид: ${hybArr[focusHour]} ${unit} (−${deltaPct}%)`;

  svg.innerHTML = `
    <defs>
      <linearGradient id="twinAreaGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#00F5D4" stop-opacity="0.34" />
        <stop offset="60%" stop-color="#38BDF8" stop-opacity="0.14" />
        <stop offset="100%" stop-color="#A78BFA" stop-opacity="0.02" />
      </linearGradient>
      <linearGradient id="twinLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#0ABAB5" />
        <stop offset="50%" stop-color="#00F5D4" />
        <stop offset="100%" stop-color="#38BDF8" />
      </linearGradient>
    </defs>
    <line x1="${padL}" y1="${yPos(gTop)}" x2="${W - padR}" y2="${yPos(gTop)}" stroke="var(--chart-grid)" stroke-dasharray="4 4" />
    <line x1="${padL}" y1="${yPos(gMid)}" x2="${W - padR}" y2="${yPos(gMid)}" stroke="var(--chart-grid)" stroke-dasharray="4 4" />
    <text x="4" y="${yPos(gTop) + 4}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">${gTop}</text>
    <text x="4" y="${yPos(gMid) + 4}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">${gMid}</text>

    <polygon points="${areaPts}" fill="url(#twinAreaGrad)" />
    <polyline points="${basePts}" fill="none" stroke="var(--chart-base-line)" stroke-width="2" stroke-dasharray="5 5" />
    <polyline points="${hybPts}" fill="none" stroke="url(#twinLineGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

    <line x1="${cx}" y1="${padT}" x2="${cx}" y2="${padT + plotH}" stroke="#00F5D4" stroke-width="1.3" stroke-dasharray="3 3" />
    <circle cx="${cx}" cy="${cyBase}" r="4.5" fill="var(--chart-base-line)" />
    <circle cx="${cx}" cy="${cyHyb}" r="6.5" fill="#00F5D4" stroke="#03090A" stroke-width="2.2" />

    <text x="${padL}" y="${H - 6}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">00:00</text>
    <text x="${xPos(6) - 14}" y="${H - 6}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">06:00</text>
    <text x="${xPos(12) - 14}" y="${H - 6}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">12:00</text>
    <text x="${xPos(18) - 14}" y="${H - 6}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">18:00</text>
    <text x="${W - 36}" y="${H - 6}" fill="var(--ink-muted)" font-size="10" font-family="JetBrains Mono">23:00</text>
  `;
}

const dualChartSvg = document.getElementById('dualChartSvg');
dualChartSvg.addEventListener('pointermove', (e) => {
  const rect = dualChartSvg.getBoundingClientRect();
  const relX = ((e.clientX - rect.left) / rect.width) * 760;
  const clamped = Math.max(44, Math.min(744, relX));
  const hoveredH = Math.round(((clamped - 44) / 700) * 23);
  if (hoveredH !== currentHour) {
    currentHour = hoveredH;
    updateAllViews();
  }
});

function updateAllViews() {
  const p = getParams();
  document.getElementById('valDayElec').textContent = p.dayElec.toFixed(2) + ' ₽/кВт·ч';
  document.getElementById('valNightElec').textContent = p.nightElec.toFixed(2) + ' ₽/кВт·ч';
  document.getElementById('valWater').textContent = p.waterM3 + ' ₽/м³';
  document.getElementById('valAmbientTemp').textContent = p.temp + ' °C';

  simulated24h = run24HourModel(p);
  const r = simulated24h[currentHour];
  twinHourRange.value = currentHour;

  const hh = String(r.h).padStart(2, '0') + ':00';
  document.getElementById('twinClockDisplay').textContent = `${hh} · ${r.isNight ? 'Ночь' : 'День'}`;

  // Update Isometric Reactor Telemetry
  document.getElementById('isoGh1Tag').textContent = `Score: ${r.tomScore} · Почва: ${r.tomSoil}%`;
  document.getElementById('isoGh2Tag').textContent = `Score: ${r.cucScore} · Почва: ${r.cucSoil}%`;
  document.getElementById('isoCoreTag').textContent = `Конденсация: ${r.condMode.toFixed(2)} · Буфер: ${r.bufKwh} кВт·ч`;
  document.getElementById('isoFocusClimate').textContent = `${p.temp.toFixed(1)} °C · Испарение ×${p.evap}`;

  // Update Digital Twin Gauges
  document.getElementById('gTomScore').textContent = r.tomScore.toFixed(1);
  document.getElementById('gTomMeta').textContent = `Томаты · Почва ${r.tomSoil}%`;
  document.getElementById('gTomBar').style.width = r.tomScore + '%';

  document.getElementById('gCucScore').textContent = r.cucScore.toFixed(1);
  document.getElementById('gCucMeta').textContent = `Огурцы · Почва ${r.cucSoil}%`;
  document.getElementById('gCucBar').style.width = r.cucScore + '%';

  document.getElementById('gCondMode').textContent = r.condMode.toFixed(2);
  document.getElementById('gCondMeta').textContent = r.condMode === 0 ? 'Выключена' : r.condMode < 0.6 ? 'Частичный режим' : 'Высокий возврат';
  document.getElementById('gCondBar').style.width = (r.condMode * 100) + '%';

  document.getElementById('gBufCharge').textContent = r.bufKwh.toFixed(1) + ' кВт·ч';
  document.getElementById('gBufMeta').textContent = `${r.bufPct}% из 120 кВт·ч`;
  document.getElementById('gBufBar').style.width = r.bufPct + '%';

  const sumW = simulated24h.reduce((acc, x) => acc + x.freshWater, 0);
  const sumE = Math.round(simulated24h.reduce((acc, x) => acc + x.hybridElec, 0));
  const sumC = Math.round(simulated24h.reduce((acc, x) => acc + x.hybridCost, 0));
  const baseC = Math.round(simulated24h.reduce((acc, x) => acc + x.baseCost, 0));
  const saveRub = Math.max(0, baseC - sumC);

  document.getElementById('sum24Water').textContent = sumW.toLocaleString('ru-RU') + ' л';
  document.getElementById('sum24WaterSave').textContent = `−${Math.round(((10000 - sumW) / 10000) * 100)}% к Baseline`;
  document.getElementById('sum24Elec').textContent = sumE.toLocaleString('ru-RU') + ' кВт·ч';
  document.getElementById('sum24ElecSave').textContent = `−${Math.round(((1700 - sumE) / 1700) * 100)}% к Baseline`;
  document.getElementById('sum24Cost').textContent = sumC.toLocaleString('ru-RU') + ' ₽';
  document.getElementById('sum24CostSave').textContent = `Экономия: ${saveRub.toLocaleString('ru-RU')} ₽`;

  renderDualChart(simulated24h, currentHour, currentChartSeries);
  updateObjectiveCalculator();
}

[inpDayElec, inpNightElec, inpWater, inpAmbientTemp].forEach((s) => s.addEventListener('input', updateAllViews));
twinHourRange.addEventListener('input', () => {
  currentHour = parseInt(twinHourRange.value, 10);
  updateAllViews();
});

document.getElementById('btnTwinStep').addEventListener('click', () => {
  currentHour = (currentHour + 1) % 24;
  updateAllViews();
});

document.getElementById('btnTwinReset').addEventListener('click', () => {
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
    document.getElementById('twinPlayText').textContent = 'Автопрогон 24ч';
  }
  currentHour = 9;
  updateAllViews();
});

document.getElementById('btnTwinPlay').addEventListener('click', () => {
  const txt = document.getElementById('twinPlayText');
  if (autoPlayTimer) {
    clearInterval(autoPlayTimer);
    autoPlayTimer = null;
    txt.textContent = 'Автопрогон 24ч';
  } else {
    window.triggerPrismShockwave();
    txt.textContent = 'Пауза';
    autoPlayTimer = setInterval(() => {
      currentHour = (currentHour + 1) % 24;
      updateAllViews();
    }, 420);
  }
});

document.querySelectorAll('.seg-tab').forEach((t) => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.seg-tab').forEach((x) => x.classList.remove('active'));
    t.classList.add('active');
    currentChartSeries = t.dataset.series;
    renderDualChart(simulated24h, currentHour, currentChartSeries);
  });
});
