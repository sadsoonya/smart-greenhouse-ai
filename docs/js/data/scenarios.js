// =========================================================================
// DATA: ECONOMIC SCENARIOS & ARCHITECTURE PIPELINE METADATA
// =========================================================================

const SCENARIO_CONFIGS = {
  rf_std: {
    name: 'Средние тарифы РФ',
    waterM3: 45,
    dayElec: 6.8,
    nightElec: 3.1,
    temp: 22,
    evap: 1.0,
    elecWeight: 72,
    waterWeight: 28,
    flowSpeed: 1.0,
    priorityLabel: 'Экономия кВт·ч',
    behavior: 'Поведение системы: умеренная конденсация (0.40) + заряд теплового буфера ночью для снижения дневного расхода электричества.'
  },
  exp_elec: {
    name: 'Дорогая электроэнергия',
    waterM3: 35,
    dayElec: 11.5,
    nightElec: 5.2,
    temp: 20,
    evap: 0.9,
    elecWeight: 90,
    waterWeight: 10,
    flowSpeed: 0.72,
    priorityLabel: 'Макс. защита кВт·ч',
    behavior: 'Поведение системы: минимальная конденсация (0.00), сдвиг тепловой нагрузки на ночь и жёсткая экономия досветки в мягком коридоре.'
  },
  exp_water: {
    name: 'Дорогая вода',
    waterM3: 280,
    dayElec: 5.5,
    nightElec: 2.5,
    temp: 27,
    evap: 1.25,
    elecWeight: 24,
    waterWeight: 76,
    flowSpeed: 1.45,
    priorityLabel: 'Возврат влаги H2O',
    behavior: 'Поведение системы: высокая управляемая конденсация (0.85), возвращающая до 50% влаги из воздуха даже ценой умеренного роста кВт·ч.'
  },
  heatwave: {
    name: 'Высокое испарение / жара',
    waterM3: 90,
    dayElec: 7.2,
    nightElec: 3.2,
    temp: 33,
    evap: 1.55,
    elecWeight: 38,
    waterWeight: 62,
    flowSpeed: 1.65,
    priorityLabel: 'Охлаждение + влага',
    behavior: 'Поведение системы: временное усиление конденсации (0.85) при высоком испарении и активный отбор холода/тепла из буферного бака.'
  }
};

const ARCH_DETAILS = [
  {
    mod: 'МОДУЛЬ: src/sensors/generator.py',
    title: 'Датчики двух умных теплиц (GH-1 и GH-2)',
    desc: 'Непрерывный опрос датчиков в GH-1 (Томаты) и GH-2 (Огурцы): уровень освещения (PPFD), влажность воздуха (%), влажность почвы (%) и температура (°C).',
    formula: 'SensorReading(hour, greenhouse, soil_moisture, air_humidity, solar_light_ppfd, air_temp_c)'
  },
  {
    mod: 'МОДУЛЬ: src/models/plant_demand.py',
    title: 'Расчёт Plant Demand Score для каждой теплицы',
    desc: 'Определяет текущую срочность потребности культуры: отклонение влажности почвы от оптимальной зоны, недостаток света и вес фазы развития (цветение и налив плодов).',
    formula: 'Score = min(100, (0.55 * water_urgency + 0.45 * light_urgency) * growth_stage_weight * 100)'
  },
  {
    mod: 'МОДУЛЬ: src/models/crop_yield.py',
    title: 'Прогноз потребности в воде и свете на 1–6 часов',
    desc: 'Оценивает сохранение производственного плана (100 кг/сут томаты + 250 кг/сут огурцы) внутри мягких допустимых коридоров влажности и фотопериода.',
    formula: 'yield_h = (target_daily / 24) * water_corridor_factor * light_corridor_factor'
  },
  {
    mod: 'МОДУЛЬ: src/optimizer/hybrid_optimizer.py',
    title: 'Глобальный оптимизатор с денежной целевой функцией',
    desc: 'Минимизирует суммарную стоимость воды и электричества при ограничении урожайности ≥ 350 кг/сут, распределяя ресурсы между теплицами по индексу отдачи.',
    formula: 'min J = cost_water * water_used + cost_elec * electricity_used + penalty * max(0, target_yield - actual_yield)'
  },
  {
    mod: 'МОДУЛЬ: src/models/resource_model.py',
    title: 'Управляющие воздействия исполнительных систем',
    desc: 'Синхронизирует полив, досветку, режим конденсации (0 / 0.3–0.5 / 0.7–1.0) и работу теплового насоса с буферным баком (120 кВт·ч).',
    formula: 'fresh_water = irrigation_l * (1 - recovery(cond_mode)); hp_kwh = net_heat / COP'
  }
];
