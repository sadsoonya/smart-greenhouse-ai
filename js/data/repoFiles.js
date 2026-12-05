// =========================================================================
// DATA: 13 REPOSITORY FILES FOR CODE STUDIO
// =========================================================================

const REPO_13_FILES = [
  {
    folder: 'Корень проекта',
    path: 'requirements.txt',
    lang: 'txt',
    code: `numpy>=1.26.0
pandas>=2.2.0
PyYAML>=6.0.1
scipy>=1.12.0
fastapi>=0.111.0
uvicorn>=0.30.0
streamlit>=1.36.0
plotly>=5.22.0`
  },
  {
    folder: 'configs/',
    path: 'configs/greenhouse_config.yaml',
    lang: 'yaml',
    code: `greenhouses:
  tomato:
id: "GH-1"
name: "Теплица N1 (Томаты)"
crop: "tomatoes"
target_yield_kg_day: 100.0
baseline_water_l_day: 4200.0
baseline_elec_kwh_day: 750.0
optimal_soil_moisture: [65.0, 75.0]
optimal_air_humidity: [60.0, 70.0]
optimal_light_ppfd: 450.0
growth_stage_weight: 1.15

  cucumber:
id: "GH-2"
name: "Теплица N2 (Огурцы)"
crop: "cucumbers"
target_yield_kg_day: 250.0
baseline_water_l_day: 5800.0
baseline_elec_kwh_day: 950.0
optimal_soil_moisture: [72.0, 82.0]
optimal_air_humidity: [70.0, 80.0]
optimal_light_ppfd: 500.0
growth_stage_weight: 1.25

shared_limits:
  max_hourly_water_l: 550.0
  max_hourly_elec_kwh: 95.0
  thermal_buffer_capacity_kwh: 120.0
  heat_pump_cop: 3.4`
  },
  {
    folder: 'configs/',
    path: 'configs/tariffs.yaml',
    lang: 'yaml',
    code: `default_rf:
  name: "Средние тарифы РФ"
  water_rub_per_m3: 45.0
  elec_day_rub_per_kwh: 6.80
  elec_night_rub_per_kwh: 3.10
  yield_penalty_rub_per_kg: 180.0`
  },
  {
    folder: 'configs/',
    path: 'configs/scenarios.yaml',
    lang: 'yaml',
    code: `scenarios:
  rf_std:
title: "Средние тарифы РФ"
water_rub_per_m3: 45.0
elec_day_rub_per_kwh: 6.80
elec_night_rub_per_kwh: 3.10
ambient_temp_c: 22.0
evaporation_factor: 1.00

  exp_elec:
title: "Дорогая электроэнергия"
water_rub_per_m3: 35.0
elec_day_rub_per_kwh: 11.50
elec_night_rub_per_kwh: 5.20
ambient_temp_c: 20.0
evaporation_factor: 0.90

  exp_water:
title: "Дорогая вода"
water_rub_per_m3: 280.0
elec_day_rub_per_kwh: 5.50
elec_night_rub_per_kwh: 2.50
ambient_temp_c: 27.0
evaporation_factor: 1.25

  heatwave:
title: "Высокое испарение / жара"
water_rub_per_m3: 90.0
elec_day_rub_per_kwh: 7.20
elec_night_rub_per_kwh: 3.20
ambient_temp_c: 33.0
evaporation_factor: 1.55`
  },
  {
    folder: 'src/sensors/',
    path: 'src/sensors/generator.py',
    lang: 'python',
    code: `from dataclasses import dataclass
import numpy as np


@dataclass
class SensorReading:
hour: int
greenhouse_key: str
soil_moisture: float
air_humidity: float
solar_light_ppfd: float
air_temp_c: float


class SensorSimulator:
"""Генератор показаний датчиков освещения, влажности воздуха и почвы."""

def __init__(self, seed: int = 42):
    self.rng = np.random.default_rng(seed)

def read_hour(
    self,
    hour: int,
    gh_key: str,
    current_soil_moisture: float,
    current_air_humidity: float,
    ambient_temp_c: float = 22.0,
) -> SensorReading:
    if 6 <= hour <= 20:
        sun_angle = np.sin(np.pi * (hour - 6) / 14.0)
        solar_ppfd = max(0.0, 410.0 * sun_angle + self.rng.normal(0, 12.0))
    else:
        solar_ppfd = 0.0

    indoor_temp = 21.5 + 0.18 * (ambient_temp_c - 20.0) + (solar_ppfd / 140.0)
    return SensorReading(
        hour=hour,
        greenhouse_key=gh_key,
        soil_moisture=round(float(np.clip(current_soil_moisture + self.rng.normal(0, 0.25), 40.0, 94.0)), 2),
        air_humidity=round(float(np.clip(current_air_humidity + self.rng.normal(0, 0.5), 40.0, 96.0)), 2),
        solar_light_ppfd=round(float(solar_ppfd), 1),
        air_temp_c=round(float(indoor_temp), 1),
    )`
  },
  {
    folder: 'src/models/',
    path: 'src/models/plant_demand.py',
    lang: 'python',
    code: `from dataclasses import dataclass
from src.sensors.generator import SensorReading


@dataclass
class DemandScoreResult:
greenhouse_key: str
water_urgency: float
light_urgency: float
total_score: float
water_deficit_l: float
light_deficit_ppfd: float


def compute_plant_demand_score(
reading: SensorReading,
gh_cfg: dict,
forecast_evap_factor: float = 1.0,
) -> DemandScoreResult:
"""Расчёт Plant Demand Score для оценки срочности потребности теплицы."""
opt_soil_min, opt_soil_max = gh_cfg["optimal_soil_moisture"]
opt_soil_mid = 0.5 * (opt_soil_min + opt_soil_max)
stage_weight = gh_cfg["growth_stage_weight"]

soil_gap = max(0.0, opt_soil_mid - reading.soil_moisture)
water_urgency = min(1.0, (soil_gap / 14.0) * forecast_evap_factor)

opt_light = gh_cfg["optimal_light_ppfd"]
if 5 <= reading.hour <= 22 and reading.solar_light_ppfd < opt_light:
    light_deficit = opt_light - reading.solar_light_ppfd
    light_urgency = min(1.0, light_deficit / opt_light)
else:
    light_deficit = 0.0
    light_urgency = 0.0

raw_score = (0.55 * water_urgency + 0.45 * light_urgency) * stage_weight * 100.0
total_score = round(min(100.0, raw_score), 2)

base_hourly_water = gh_cfg["baseline_water_l_day"] / 24.0
water_deficit_l = round(base_hourly_water * (0.4 + 1.15 * water_urgency) * forecast_evap_factor, 2)

return DemandScoreResult(
    greenhouse_key=reading.greenhouse_key,
    water_urgency=round(water_urgency, 3),
    light_urgency=round(light_urgency, 3),
    total_score=total_score,
    water_deficit_l=water_deficit_l,
    light_deficit_ppfd=round(light_deficit, 1),
)`
  },
  {
    folder: 'src/models/',
    path: 'src/models/resource_model.py',
    lang: 'python',
    code: `from dataclasses import dataclass


@dataclass
class ResourceBalance:
fresh_water_l: float
condensed_water_l: float
total_irrigation_l: float
lighting_kwh: float
condensation_kwh: float
heat_pump_kwh: float
buffer_charge_kwh: float
total_elec_kwh: float


class HybridResourceModel:
"""Модель управляемой конденсации и теплового насоса с буферным баком."""

def __init__(self, cop: float = 3.4, buffer_capacity_kwh: float = 120.0):
    self.cop = cop
    self.buffer_capacity_kwh = buffer_capacity_kwh
    self.buffer_charge_kwh = 58.0

def evaluate_step(
    self,
    hour: int,
    irrigation_l: float,
    supp_light_ppfd: float,
    condensation_mode: float,
    ambient_temp_c: float,
    is_night_tariff: bool,
) -> ResourceBalance:
    recovery_ratio = min(0.62, 0.58 * condensation_mode)
    condensed_water_l = irrigation_l * recovery_ratio
    fresh_water_l = max(0.0, irrigation_l - condensed_water_l)

    condensation_kwh = 13.0 * (condensation_mode ** 1.35)
    lighting_kwh = supp_light_ppfd * 0.042

    thermal_demand = max(3.5, (23.0 - ambient_temp_c) * 1.2 + (6.5 if is_night_tariff else 2.0))
    net_heat = max(0.0, thermal_demand - condensation_kwh * 0.65)

    if is_night_tariff:
        charge_add = min(12.0, self.buffer_capacity_kwh - self.buffer_charge_kwh)
        self.buffer_charge_kwh += charge_add
        heat_pump_kwh = (net_heat + charge_add) / self.cop
    else:
        discharge = min(self.buffer_charge_kwh, net_heat * 0.72)
        self.buffer_charge_kwh -= discharge
        heat_pump_kwh = max(0.0, net_heat - discharge) / self.cop

    total_elec_kwh = lighting_kwh + condensation_kwh + heat_pump_kwh
    return ResourceBalance(
        fresh_water_l=round(fresh_water_l, 2),
        condensed_water_l=round(condensed_water_l, 2),
        total_irrigation_l=round(irrigation_l, 2),
        lighting_kwh=round(lighting_kwh, 2),
        condensation_kwh=round(condensation_kwh, 2),
        heat_pump_kwh=round(heat_pump_kwh, 2),
        buffer_charge_kwh=round(self.buffer_charge_kwh, 1),
        total_elec_kwh=round(total_elec_kwh, 2),
    )`
  },
  {
    folder: 'src/models/',
    path: 'src/models/crop_yield.py',
    lang: 'python',
    code: `def estimate_hourly_yield_kg(
target_daily_yield_kg: float,
soil_moisture: float,
opt_soil_range: list[float],
total_light_ppfd: float,
opt_light_ppfd: float,
hour: int,
) -> float:
"""Оценка часового урожая с учётом мягких допустимых коридоров."""
base_hourly = target_daily_yield_kg / 24.0
s_min, s_max = opt_soil_range

if (s_min - 4.0) <= soil_moisture <= (s_max + 4.0):
    water_factor = 1.0
else:
    water_factor = 0.92

if 5 <= hour <= 22:
    light_ratio = total_light_ppfd / max(1.0, opt_light_ppfd)
    light_factor = 1.0 if light_ratio >= 0.80 else 0.90
else:
    light_factor = 1.0

return round(base_hourly * water_factor * light_factor, 3)`
  },
  {
    folder: 'src/optimizer/',
    path: 'src/optimizer/hybrid_optimizer.py',
    lang: 'python',
    code: `from dataclasses import dataclass
from src.models.plant_demand import DemandScoreResult
from src.models.resource_model import HybridResourceModel, ResourceBalance


@dataclass
class ControlAction:
hour: int
tomato_irrigation_l: float
cucumber_irrigation_l: float
condensation_mode: float
objective_cost_rub: float
balance: ResourceBalance


class HybridResourceOptimizer:
"""
Глобальный оптимизатор двух теплиц как единого объекта.
Целевая функция:
  min (cost_water * water_used + cost_elec * electricity_used + penalty * max(0, target_yield - actual_yield))
"""

def __init__(self, shared_limits: dict, tariff_cfg: dict):
    self.shared_limits = shared_limits
    self.tariff_cfg = tariff_cfg
    self.resource_model = HybridResourceModel(
        cop=shared_limits["heat_pump_cop"],
        buffer_capacity_kwh=shared_limits["thermal_buffer_capacity_kwh"],
    )

def get_tariffs(self, hour: int) -> tuple[float, float, bool]:
    water_rub_l = self.tariff_cfg["water_rub_per_m3"] / 1000.0
    is_night = hour >= 23 or hour < 7
    elec_rub = (
        self.tariff_cfg["elec_night_rub_per_kwh"]
        if is_night
        else self.tariff_cfg["elec_day_rub_per_kwh"]
    )
    return water_rub_l, elec_rub, is_night

def optimize_hour(
    self,
    hour: int,
    demands: dict[str, DemandScoreResult],
    ambient_temp_c: float,
    evap_factor: float,
    actual_yield_kg: float,
    target_yield_kg: float,
) -> ControlAction:
    water_cost, elec_cost, is_night = self.get_tariffs(hour)
    penalty = self.tariff_cfg.get("yield_penalty_rub_per_kg", 180.0)

    d_tom = demands["tomato"]
    d_cuc = demands["cucumber"]
    gross_water = min(
        self.shared_limits["max_hourly_water_l"],
        d_tom.water_deficit_l + d_cuc.water_deficit_l,
    )

    share_tom = d_tom.total_score / max(1.0, d_tom.total_score + d_cuc.total_score)
    irr_tom = round(gross_water * share_tom, 2)
    irr_cuc = round(gross_water * (1.0 - share_tom), 2)

    water_save_rub = water_cost * gross_water * 0.48
    cond_elec_rub = elec_cost * 8.2
    if ambient_temp_c >= 31.0 or water_save_rub > cond_elec_rub * 0.92:
        cond_mode = 0.85
    elif water_save_rub > cond_elec_rub * 0.40 or evap_factor >= 1.2:
        cond_mode = 0.40
    else:
        cond_mode = 0.0

    light_factor = 0.82 if (not is_night and elec_cost > 9.0) else 0.91
    supp_light = (d_tom.light_deficit_ppfd + d_cuc.light_deficit_ppfd) * light_factor

    balance = self.resource_model.evaluate_step(
        hour=hour,
        irrigation_l=gross_water,
        supp_light_ppfd=supp_light,
        condensation_mode=cond_mode,
        ambient_temp_c=ambient_temp_c,
        is_night_tariff=is_night,
    )

    shortfall = max(0.0, target_yield_kg - actual_yield_kg)
    obj_cost = round(
        water_cost * balance.fresh_water_l
        + elec_cost * balance.total_elec_kwh
        + penalty * shortfall,
        2,
    )

    return ControlAction(
        hour=hour,
        tomato_irrigation_l=irr_tom,
        cucumber_irrigation_l=irr_cuc,
        condensation_mode=cond_mode,
        objective_cost_rub=obj_cost,
        balance=balance,
    )`
  },
  {
    folder: 'src/simulation/',
    path: 'src/simulation/digital_twin.py',
    lang: 'python',
    code: `from src.sensors.generator import SensorSimulator
from src.models.plant_demand import compute_plant_demand_score
from src.models.crop_yield import estimate_hourly_yield_kg
from src.optimizer.hybrid_optimizer import HybridResourceOptimizer


class DigitalTwinComplex:
"""Цифровой двойник агрокомплекса из двух умных теплиц (350 кг/сут)."""

def __init__(self, gh_cfg: dict, tariff_cfg: dict, ambient_temp_c: float = 22.0, evap_factor: float = 1.0):
    self.gh_cfg = gh_cfg["greenhouses"]
    self.shared_limits = gh_cfg["shared_limits"]
    self.tariff_cfg = tariff_cfg
    self.ambient_temp_c = ambient_temp_c
    self.evap_factor = evap_factor
    self.sensors = SensorSimulator(seed=42)
    self.optimizer = HybridResourceOptimizer(self.shared_limits, self.tariff_cfg)

def simulate_24h(self) -> dict:
    tom_soil, cuc_soil = 69.5, 76.8
    total_water, total_elec, total_yield, total_cost = 0.0, 0.0, 0.0, 0.0
    timeline = []

    for hour in range(24):
        r_tom = self.sensors.read_hour(hour, "tomato", tom_soil, 65.0, self.ambient_temp_c)
        r_cuc = self.sensors.read_hour(hour, "cucumber", cuc_soil, 74.0, self.ambient_temp_c)

        d_tom = compute_plant_demand_score(r_tom, self.gh_cfg["tomato"], self.evap_factor)
        d_cuc = compute_plant_demand_score(r_cuc, self.gh_cfg["cucumber"], self.evap_factor)

        y_tom = estimate_hourly_yield_kg(100.0, tom_soil, [65.0, 75.0], 420.0, 450.0, hour)
        y_cuc = estimate_hourly_yield_kg(250.0, cuc_soil, [72.0, 82.0], 470.0, 500.0, hour)
        actual_yield = round(y_tom + y_cuc, 3)

        action = self.optimizer.optimize_hour(
            hour=hour,
            demands={"tomato": d_tom, "cucumber": d_cuc},
            ambient_temp_c=self.ambient_temp_c,
            evap_factor=self.evap_factor,
            actual_yield_kg=actual_yield,
            target_yield_kg=round(350.0 / 24.0, 3),
        )

        tom_soil = max(61.0, min(79.0, tom_soil - 1.45 * self.evap_factor + action.tomato_irrigation_l * 0.012))
        cuc_soil = max(68.0, min(86.0, cuc_soil - 1.65 * self.evap_factor + action.cucumber_irrigation_l * 0.011))

        total_water += action.balance.fresh_water_l
        total_elec += action.balance.total_elec_kwh
        total_yield += actual_yield
        total_cost += action.objective_cost_rub

        timeline.append({
            "hour": hour,
            "score_tomato": d_tom.total_score,
            "score_cucumber": d_cuc.total_score,
            "condensation": action.condensation_mode,
            "water_l": action.balance.fresh_water_l,
            "elec_kwh": action.balance.total_elec_kwh,
            "buffer_kwh": action.balance.buffer_charge_kwh,
            "cost_rub": action.objective_cost_rub,
        })

    return {
        "total_water_l": round(total_water, 1),
        "total_elec_kwh": round(total_elec, 1),
        "total_yield_kg": round(total_yield, 1),
        "total_cost_rub": round(total_cost, 1),
        "timeline": timeline,
    }`
  },
  {
    folder: 'src/api/',
    path: 'src/api/server.py',
    lang: 'python',
    code: `import yaml
from fastapi import FastAPI
from pydantic import BaseModel
from src.simulation.digital_twin import DigitalTwinComplex

app = FastAPI(title="SmartGreenhouseAI API", version="1.0.0")

with open("configs/greenhouse_config.yaml", "r", encoding="utf-8") as f:
GH_CFG = yaml.safe_load(f)


class SimulationRequest(BaseModel):
water_rub_per_m3: float = 45.0
elec_day_rub_per_kwh: float = 6.80
elec_night_rub_per_kwh: float = 3.10
ambient_temp_c: float = 22.0
evap_factor: float = 1.00


@app.post("/api/v1/simulate")
def simulate_complex(req: SimulationRequest):
tariff_cfg = {
    "water_rub_per_m3": req.water_rub_per_m3,
    "elec_day_rub_per_kwh": req.elec_day_rub_per_kwh,
    "elec_night_rub_per_kwh": req.elec_night_rub_per_kwh,
    "yield_penalty_rub_per_kg": 180.0,
}
twin = DigitalTwinComplex(GH_CFG, tariff_cfg, req.ambient_temp_c, req.evap_factor)
return twin.simulate_24h()`
  },
  {
    folder: 'src/api/',
    path: 'src/api/dashboard.py',
    lang: 'python',
    code: `import yaml
import streamlit as st
from src.simulation.digital_twin import DigitalTwinComplex

st.set_page_config(page_title="SmartGreenhouseAI", layout="wide")
st.title("SmartGreenhouseAI — Гибридная оптимизация ресурсов")

with open("configs/greenhouse_config.yaml", "r", encoding="utf-8") as f:
gh_cfg = yaml.safe_load(f)

water_m3 = st.slider("Тариф на воду (руб/м3)", 20.0, 300.0, 45.0, 5.0)
elec_day = st.slider("Дневной тариф кВт*ч (руб)", 3.0, 14.0, 6.8, 0.2)
elec_night = st.slider("Ночной тариф кВт*ч (руб)", 1.5, 8.0, 3.1, 0.1)
temp_c = st.slider("Внешняя температура (C)", 14.0, 38.0, 22.0, 1.0)

tariff_cfg = {
"water_rub_per_m3": water_m3,
"elec_day_rub_per_kwh": elec_day,
"elec_night_rub_per_kwh": elec_night,
"yield_penalty_rub_per_kg": 180.0,
}

res = DigitalTwinComplex(gh_cfg, tariff_cfg, temp_c, 1.0).simulate_24h()
col1, col2, col3 = st.columns(3)
col1.metric("Вода / сутки", f"{res['total_water_l']} л", "Baseline: 10 000 л")
col2.metric("Электроэнергия / сутки", f"{res['total_elec_kwh']} кВт*ч", "Baseline: 1 700 кВт*ч")
col3.metric("Урожайность", f"{res['total_yield_kg']} кг/сут", "План: 350 кг/сут")`
  },
  {
    folder: 'scripts/',
    path: 'scripts/run_simulation.py',
    lang: 'python',
    code: `import yaml
from src.simulation.digital_twin import DigitalTwinComplex


def main():
with open("configs/greenhouse_config.yaml", "r", encoding="utf-8") as f:
    gh_cfg = yaml.safe_load(f)
with open("configs/scenarios.yaml", "r", encoding="utf-8") as f:
    scenarios = yaml.safe_load(f)["scenarios"]

for key, sc in scenarios.items():
    tariff_cfg = {
        "water_rub_per_m3": sc["water_rub_per_m3"],
        "elec_day_rub_per_kwh": sc["elec_day_rub_per_kwh"],
        "elec_night_rub_per_kwh": sc["elec_night_rub_per_kwh"],
        "yield_penalty_rub_per_kg": 180.0,
    }
    twin = DigitalTwinComplex(gh_cfg, tariff_cfg, sc["ambient_temp_c"], sc["evaporation_factor"])
    result = twin.simulate_24h()
    print(
        f"[{sc['title']}] Вода: {result['total_water_l']} л | "
        f"Эл-во: {result['total_elec_kwh']} кВт*ч | "
        f"Урожай: {result['total_yield_kg']} кг | "
        f"Затраты: {result['total_cost_rub']} руб"
    )


if __name__ == "__main__":
main()`
  }
];
