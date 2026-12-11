# HYDROFLEET — AI / ML / Computer Vision / Agent Feature Suggestions

This document proposes future features for HYDROFLEET that use **AI, Machine Learning, Computer Vision, and Agents**. It is aligned with the current product context: heavy-duty fleet operations on the Angola corridor (Luanda–Huambo), diesel-to-hydrogen transition planning, route simulation, and infrastructure feasibility.

> Status: **proposal / roadmap ideas** (not implemented).  
> Principle: keep recommendations transparent, explainable, and labeled as estimates/assumptions where data is uncertain.

---

## 1) Dynamic Hydrogen Refuelling Station Suggester (Map + Corridor) — Recommended

A dynamic, map-based recommender that suggests where to place hydrogen refuelling stations for a selected route/corridor.

### User flow
1. User selects a **corridor/route** on the Network Map (or draws/selects origin–destination).
2. User sets scenario inputs: vehicle (e.g. Hyundai XCIENT Fuel Cell), tank (31.08 kg), consumption (8 kg/100 km), reserve %, payload/terrain/conditions, return trip, trips/day.
3. System computes the **energy/range envelope** and detects **coverage gaps**.
4. Map displays **suggested station candidates** (pins/heat) with ranking and justification.
5. User can compare options (1 station vs 2 stations), save a scenario, and export a report.

### Inputs
- Route geometry, distance, elevation/terrain profile (from map/routing).
- Vehicle/range model: `H = D * c / 100`, usable range = `tank / consumption * 100 * (1 - reserve)`.
- Existing/planned/simulated stations and their status/capacity.
- Demand: trips/day, fleet size, kg H₂/day (`N * H`).
- Constraints: max detour km, preferred towns (Quibala, Waku-Kungo, Alto Hama), road access.
- Optional enrichment: grid/renewable proximity, land use, population/industrial hubs, CAPEX/OPEX assumptions.

### How it works (phased)
- **Phase 1 (rule-based, fast):** coverage-gap solver along the route polyline. Place candidate points at gap midpoints / reachable-range boundaries; snap to nearest known town/road node; score with transparent weights.
- **Phase 2 (optimization):** set-cover / p-median style optimization to minimize number/cost of stations while covering all trips (including reserve and return legs).
- **Phase 3 (ML-assisted):** learn ranking weights from historical/ simulated outcomes (cost, detour, served demand, uptime, grid availability). Forecast demand to size station capacity.

### Scoring model (example, explainable)
`Score = w1*coverage_gain + w2*demand_served + w3*grid_renewable_proximity + w4*road_access + w5*hub_proximity - w6*capex_proxy - w7*detour_km`

Each suggestion shows: *“Suggested because it closes the 264–595 km gap, sits near Quibala (low detour), and serves 238 kg/day for 5 trips.”*

### Output (per suggested station)
- Map pin + km marker from origin (and leg coverage).
- Recommended capacity (kg/day), storage (kg), dispenser type (350/700 bar), utilization %.
- Estimated daily energy need (kWh/day, electrolysis 50–55 kWh/kg) and supply note.
- CAPEX/OPEX band (assumption-labeled), payback scenario.
- Confidence/risk label and “why here” explanation.
- Impact: refuels required, feasible/infeasible legs, CO₂ avoided vs diesel.

### Why it fits HYDROFLEET
- Uses existing route geometry, simulator formulas, and station data.
- Directly answers the corridor question (e.g. Quibala stop at 332 km; min top-up 17–20 kg).
- High demo value: visual, dynamic, and defensible.

---

## 2) Machine Learning Features

| Feature | Value | Data needed | Notes |
|---|---|---|---|
| **Consumption prediction (calibrated)** | Predict real kg/100 km or L/100 km per trip; calibrate the physics model. | Actual trip fuel, load, terrain, weather, driver, speed. | Start hybrid: physics baseline + ML residual correction. |
| **ETA / delay prediction** | More reliable arrival times and delay risk. | Trip timestamps, route, traffic/weather, stops, delays. | Gradient-boosted model; show confidence interval. |
| **Hydrogen demand forecasting** | Forecast kg H₂/day per corridor/station. | Trip schedules, fleet growth, seasonality. | Time-series (Prophet/ARIMA/XGBoost); sizes stations. |
| **Predictive maintenance** | Predict failures/downtime for trucks (incl. fuel-cell stack). | Odometer, fault codes, service history, telemetry. | Reduces downtime; flags XCIENT service windows. |
| **Anomaly detection (fuel/energy)** | Detect abnormal consumption, leaks, or theft. | Refuel events, trip consumption, tank levels. | Unsupervised (isolation forest) + rules. |
| **Station siting ranking model** | Learn best station locations from outcomes. | Candidate features + realized utilization/cost. | Evolves Phase 1 suggester into ML-ranked. |
| **CO₂ / cost forecasting** | Project emissions and TCO under adoption scenarios. | Fleet mix, prices, km, energy factors. | Supports transition-plan decisions. |

---

## 3) Computer Vision Features

| Feature | Value | Input | Notes |
|---|---|---|---|
| **Odometer / dashboard OCR** | Auto-capture km and fuel/hydrogen level from photos. | Driver mobile photo. | Reduces manual entry errors. |
| **Cargo/load verification** | Confirm load state, seal presence, cargo count. | Gate/yard camera or phone. | Helps payload assumptions and security. |
| **Vehicle damage inspection** | Detect dents/leaks/tire wear at check-in/out. | Phone/wall camera images. | Vision model + inspection checklist. |
| **Driver fatigue/distraction alert** | Safety alerts for drowsiness/phone use. | In-cab camera (edge). | Privacy-sensitive; opt-in, on-device, safety-only. |
| **License plate / vehicle ID recognition** | Auto-identify truck at depot/station. | Gate camera. | Links refuel/maintenance events to vehicle. |
| **Hydrogen station safety monitoring** | Detect leaks/smoke/unsafe presence in zones. | Fixed cameras + sensors. | Safety-critical; fuse with gas sensors, human-in-loop. |
| **Document OCR** | Extract delivery notes, refuel receipts, invoices. | Scanned/photo docs. | Feeds trips/refuel/cost records automatically. |

*CV features should include privacy, consent, data-retention, and safety-review controls.*

---

## 4) Agentic (AI Agent) Features

| Agent | What it does | Tools/actions |
|---|---|---|
| **Fleet Ops Copilot (chat agent)** | Answers “why is this trip late?”, “which truck should run Luanda–Huambo?” | Reads trips/vehicles/routes; explains with data. |
| **Route & Refuel Planning Agent** | Plans route, refuel stops, departure time; recommends station stops dynamically. | Simulator + map + station APIs; outputs plan. |
| **Station Siting Agent** | Runs multi-scenario station placement (1/2/3 stops), compares cost/coverage/CO₂, writes recommendation. | Suggester + simulation + report generator. |
| **Maintenance Agent** | Monitors health signals, schedules service, creates work orders. | Maintenance records, rules/ML risk score, notifications. |
| **Emission/Compliance Reporting Agent** | Auto-generates monthly CO₂/energy reports with assumptions labeled. | Analytics + report export (PDF/CSV). |
| **Anomaly Response Agent** | Detects abnormal fuel/route behavior and proposes actions. | Anomaly model + alerts + trip/telemetry context. |
| **Procurement/TCO Agent** | Compares diesel vs hydrogen TCO for fleet adoption scenarios. | Fleet simulator, prices, CAPEX assumptions. |

### Agent guardrails
- Human approval for high-impact actions (schedule, purchase, station commitment).
- Show sources/calculations (kg H₂, kWh, AOA, CO₂ formulas).
- Label assumptions (prices, projected stations, simulated data).
- Audit log of agent recommendations/actions.

---

## 5) Data & Prerequisites

- **Telemetry**: GPS, speed, load, fuel/hydrogen level, tank pressure/temperature (for real ML).
- **Trip actuals**: real consumption, refuel qty, timestamps, delays.
- **Station data**: real availability, price, capacity, queue time.
- **External data**: weather, traffic, elevation, electricity tariffs/renewables.
- **MLOps**: feature store, model monitoring, retraining, evaluation.

Start with the project’s existing formulas/simulations (transparent) and layer ML where real data exists.

---

## 6) Suggested Priority (Impact vs Effort)

**Quick wins (high impact, low/med effort)**
1. Dynamic Hydrogen Refuelling Station Suggester (Phase 1 rule-based) — uses current map/simulator.
2. Ops Copilot (RAG/chat over existing data) — explain dashboards/simulations.
3. Document/Odometer OCR — reduce manual entry.

**Next**
4. Demand forecasting + station capacity sizing.
5. ETA/delay prediction.
6. Agentic station-siting scenario comparison + report.

**Later (needs telemetry/CV infra)**
7. Predictive maintenance, anomaly detection.
8. In-cab/gate computer vision (with privacy/safety governance).
