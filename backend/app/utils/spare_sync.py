from datetime import date

from ..extensions import db
from ..models import SpareCatalogItem, UnitComponent
from .ro_defaults import add_months, recalculate_unit_schedules


def resolve_custom_spares_snapshots(raw_ids) -> list[dict]:
    """
    Converts a list of SpareCatalogItem IDs into lightweight JSON-safe
    snapshots for storing requested custom spares on a booking ticket.
    """
    if not isinstance(raw_ids, list) or len(raw_ids) == 0:
        return []

    parsed_ids = []
    for raw in raw_ids:
        try:
            parsed_ids.append(int(raw))
        except (TypeError, ValueError):
            continue

    if not parsed_ids:
        return []

    items = SpareCatalogItem.query.filter(
        SpareCatalogItem.id.in_(parsed_ids),
        SpareCatalogItem.is_active.is_(True),
    ).all()
    by_id = {item.id: item for item in items}

    snapshots = []
    seen = set()
    for pid in parsed_ids:
        item = by_id.get(pid)
        if item and item.id not in seen:
            seen.add(item.id)
            snapshots.append(
                {
                    "id": item.id,
                    "name": item.name,
                    "category": item.category,
                    "component_type": item.component_type,
                    "default_warranty_months": item.default_warranty_months,
                    "warranty_provider": item.warranty_provider,
                    "default_due_months": item.default_due_months,
                    "default_cost": (
                        float(item.default_cost)
                        if item.default_cost is not None
                        else None
                    ),
                }
            )
    return snapshots


def apply_replaced_spares_to_ticket(ticket, spare_ids: list) -> list[str]:
    """
    Syncs one or more selected SpareCatalogItem IDs from a service ticket:
    - Updates matching UnitComponent rows on ticket.unit (or inserts new ones
      such as FR / TDS Controller / Commercial spares) with today's install date.
    - Recalculates pre-filter & upcoming service due dates on domestic units.
    - Applies direct manufacturer warranties for commercial spares.
    - Appends all replaced spare names to ticket.spares_used for Service History.
    """
    parsed_ids = []
    for raw_id in spare_ids or []:
        try:
            parsed_ids.append(int(raw_id))
        except (TypeError, ValueError):
            continue

    if not parsed_ids:
        return []

    items = SpareCatalogItem.query.filter(SpareCatalogItem.id.in_(parsed_ids)).all()
    if not items:
        return []

    today = date.today()
    replaced_names = []
    unit = ticket.unit

    for item in items:
        replaced_names.append(item.name)

        if not unit:
            continue

        existing_comp = None
        if item.component_type == "pre_filter" and unit.category == "domestic":
            existing_comp = next(
                (c for c in unit.components if c.component_type == "pre_filter"),
                None,
            )
        if not existing_comp:
            item_lower = item.name.strip().lower()
            existing_comp = next(
                (
                    c
                    for c in unit.components
                    if c.component_name.strip().lower() == item_lower
                ),
                None,
            )

        is_commercial = unit.category == "commercial"

        if existing_comp:
            existing_comp.installed_date = today

            if item.component_type == "pre_filter" and not is_commercial:
                if "yarn" in item.name.lower() or "aquaguard" in item.name.lower():
                    unit.pre_filter_type = "yarn_special"
                else:
                    unit.pre_filter_type = "normal_spun"
                unit.pre_filter_last_changed = today
                existing_comp.component_name = item.name
                if item.default_cost is not None:
                    existing_comp.unit_cost = item.default_cost
            elif item.default_due_months and item.default_due_months > 0:
                existing_comp.next_due_date = add_months(today, item.default_due_months)

            if is_commercial and item.default_warranty_months > 0:
                existing_comp.warranty_months = item.default_warranty_months
                existing_comp.warranty_provider = (
                    item.warranty_provider or "manufacturer"
                )
                existing_comp.warranty_end = add_months(
                    today, item.default_warranty_months
                )
        else:
            warranty_months = (
                item.default_warranty_months if is_commercial else 0
            )
            warranty_provider = (
                item.warranty_provider
                if (is_commercial and warranty_months > 0)
                else "none"
            )
            warranty_end = (
                add_months(today, warranty_months) if warranty_months > 0 else None
            )
            next_due = (
                add_months(today, item.default_due_months)
                if item.default_due_months and item.default_due_months > 0
                else None
            )

            if item.component_type == "pre_filter" and not is_commercial:
                if "yarn" in item.name.lower() or "aquaguard" in item.name.lower():
                    unit.pre_filter_type = "yarn_special"
                else:
                    unit.pre_filter_type = "normal_spun"
                unit.pre_filter_last_changed = today

            new_comp = UnitComponent(
                unit_id=unit.id,
                component_name=item.name,
                component_type=item.component_type,
                manufacturer=(
                    "Manufacturer" if warranty_provider == "manufacturer" else unit.brand
                ),
                installed_date=today,
                warranty_months=warranty_months,
                warranty_end=warranty_end,
                warranty_provider=warranty_provider,
                unit_cost=item.default_cost,
                next_due_date=next_due,
                notes=f"Replaced during service {ticket.ticket_ref}",
            )
            db.session.add(new_comp)

    if unit:
        db.session.flush()
        db.session.refresh(unit)
        recalculate_unit_schedules(unit)

    existing_parts = [
        p.strip() for p in (ticket.spares_used or "").split(",") if p.strip()
    ]
    lower_existing = {p.lower() for p in existing_parts}
    for name in replaced_names:
        if name.lower() not in lower_existing:
            existing_parts.append(name)
            lower_existing.add(name.lower())

    ticket.spares_used = ", ".join(existing_parts) if existing_parts else None
    return replaced_names