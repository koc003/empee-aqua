import calendar
from datetime import date

DOMESTIC_NEW_UNIT_AMC_MONTHS = 12
MIN_VISIT_CHARGE_LOCAL_HOSUR = 300

PRE_FILTER_CONFIG = {
    "normal_spun": {
        "label": "External Pre-Filter (Normal Spun)",
        "cost": 150,
    },
    "yarn_special": {
        "label": "External Pre-Filter (Aquaguard / Yarn Spun Cartridge)",
        "cost": 450,
    },
}

# Standard domestic RO components & Empee Aqua warranty policy
DOMESTIC_DEFAULT_COMPONENTS = [
    {
        "component_name": "Booster Pump",
        "component_type": "pump",
        "warranty_months": 24,
        "warranty_provider": "empee_aqua",
        "notes": "2-year warranty; covered free under 1-year new-unit AMC",
    },
    {
        "component_name": "Power Adapter (SMPS)",
        "component_type": "electrical",
        "warranty_months": 6,
        "warranty_provider": "empee_aqua",
        "notes": "6-month warranty; covered free under 1-year new-unit AMC",
    },
    {
        "component_name": "Solenoid Valve (SV)",
        "component_type": "electrical",
        "warranty_months": 6,
        "warranty_provider": "empee_aqua",
        "notes": "6-month warranty; covered free under 1-year new-unit AMC",
    },
    {
        "component_name": "Float & Switch",
        "component_type": "electrical",
        "warranty_months": 6,
        "warranty_provider": "empee_aqua",
        "notes": "6-month warranty including switch; covered free under 1-year new-unit AMC",
    },
    {
        "component_name": "RO Membrane",
        "component_type": "membrane",
        "warranty_months": 0,
        "warranty_provider": "none",
        "notes": "No standalone warranty; free replacement during 1-year new-unit AMC if overhead tank & ground sump are algae-free",
    },
    {
        "component_name": "Sediment Filter",
        "component_type": "filter",
        "warranty_months": 0,
        "warranty_provider": "none",
        "notes": "No standalone warranty; free replacement during 1-year new-unit AMC if overhead tank & ground sump are algae-free",
    },
    {
        "component_name": "Pre/Post-Carbon Filter",
        "component_type": "filter",
        "warranty_months": 0,
        "warranty_provider": "none",
        "notes": "No standalone warranty; free replacement during 1-year new-unit AMC if overhead tank & ground sump are algae-free",
    },
    {
        "component_name": "Mineral Cartridge",
        "component_type": "filter",
        "warranty_months": 0,
        "warranty_provider": "none",
        "notes": "No standalone warranty; free replacement during 1-year new-unit AMC if overhead tank & ground sump are algae-free",
    },
]


def add_months(start_date: date, months: int) -> date:
    month_index = start_date.month - 1 + months
    year = start_date.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(start_date.day, last_day))


def get_pre_filter_interval_months(
    pre_filter_type: str | None, household_members: int | None
) -> int:
    """
    Normal Spun (₹150): 6+ members -> 3 mo, 3–5 (incl. 4) -> 4 mo, 1–2 -> 6 mo.
    Special Aquaguard / Yarn Cartridge (₹450): 12 months (1 year).
    """
    if pre_filter_type == "yarn_special":
        return 12

    members = household_members if household_members and household_members > 0 else 4
    if members >= 6:
        return 3
    if members >= 3:
        return 4
    return 6


def recalculate_unit_schedules(unit) -> None:
    """
    Recomputes pre_filter_next_due and overall next_service_due for domestic units.
    Commercial units do not use AMC or domestic pre-filter intervals.
    """
    if unit.category != "domestic":
        unit.pre_filter_next_due = None
        return

    interval_months = get_pre_filter_interval_months(
        unit.pre_filter_type, unit.household_members
    )
    base_pre_filter_date = unit.pre_filter_last_changed or unit.install_date

    if base_pre_filter_date:
        unit.pre_filter_next_due = add_months(base_pre_filter_date, interval_months)
    else:
        unit.pre_filter_next_due = None

    # Sync the external pre-filter component row if it exists on the unit
    for comp in unit.components or []:
        if comp.component_type == "pre_filter":
            cfg = PRE_FILTER_CONFIG.get(
                unit.pre_filter_type or "normal_spun",
                PRE_FILTER_CONFIG["normal_spun"],
            )
            comp.component_name = cfg["label"]
            comp.unit_cost = cfg["cost"]
            if base_pre_filter_date:
                comp.installed_date = base_pre_filter_date
                comp.next_due_date = unit.pre_filter_next_due

    # Overall upcoming service date = earliest upcoming component/pre-filter due date
    candidate_dates = []
    if unit.pre_filter_next_due:
        candidate_dates.append(unit.pre_filter_next_due)

    for comp in unit.components or []:
        if comp.next_due_date:
            candidate_dates.append(comp.next_due_date)

    if candidate_dates:
        unit.next_service_due = min(candidate_dates)
    elif unit.install_date:
        unit.next_service_due = add_months(unit.install_date, interval_months)
    else:
        unit.next_service_due = None


def build_default_domestic_components(unit, install_dt: date) -> list[dict]:
    """
    Returns ready-to-insert UnitComponent dicts for a newly registered domestic RO.
    """
    rows = []
    for item in DOMESTIC_DEFAULT_COMPONENTS:
        w_months = item["warranty_months"]
        w_end = add_months(install_dt, w_months) if w_months > 0 else None
        # Standard internal filter set routine check at 12 months
        next_due = (
            add_months(install_dt, 12)
            if item["component_type"] == "filter"
            else None
        )
        rows.append(
            {
                "component_name": item["component_name"],
                "component_type": item["component_type"],
                "manufacturer": unit.brand or "Empee Aqua",
                "installed_date": install_dt,
                "warranty_months": w_months,
                "warranty_end": w_end,
                "warranty_provider": item["warranty_provider"],
                "next_due_date": next_due,
                "notes": item["notes"],
            }
        )

    pf_type = unit.pre_filter_type or "normal_spun"
    pf_cfg = PRE_FILTER_CONFIG.get(pf_type, PRE_FILTER_CONFIG["normal_spun"])
    pf_months = get_pre_filter_interval_months(pf_type, unit.household_members)
    rows.append(
        {
            "component_name": pf_cfg["label"],
            "component_type": "pre_filter",
            "manufacturer": "Aquaguard / Yarn" if pf_type == "yarn_special" else "Standard Spun",
            "installed_date": install_dt,
            "warranty_months": 0,
            "warranty_end": None,
            "warranty_provider": "none",
            "unit_cost": pf_cfg["cost"],
            "next_due_date": add_months(install_dt, pf_months),
            "notes": f"₹{pf_cfg['cost']} cartridge — cycle based on household size",
        }
    )

    return rows