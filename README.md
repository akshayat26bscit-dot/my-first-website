# Connecta – Local Community

**Senjerimalai, Coimbatore · Tamil Nadu 641665**

Connecta is a mobile-friendly residential community management and directory application built with HTML5, CSS3, and Vanilla JavaScript (zero build step, offline-ready with `localStorage`).

## Features (Prompt 1)

- **Overview Dashboard**: Live household, committee, local service, and emergency contact summaries; street coverage bars; recently updated directory entries; Senjerimalai community profile.
- **Residents Directory**: Full CRUD (add, view profile, edit, delete with confirmation), live search (name, door no., phone, occupation, blood group, notes), multi-facet filtering (street, household type, status, role/committee), sorting, Card Grid / Table view toggle, duplicate door-number warning, and one-tap call/email/copy actions.
- **Streets & Blocks Organizer**: Group households by street/lane (`Temple Road`, `Hill View Street`, `Sulur Main Road`, `Palladam Road`, `Agraharam Lane`, `Kaveri Nagar`), view owner/tenant breakdowns and street coordinators, and add/edit/delete streets (renaming cascades to assigned residents and services).
- **Local Services Directory**: Categorized neighborhood vendor directory (Electrician, Plumber, Medical & Pharmacy, Grocery, Water Supplier, Transport, Milk & Dairy, Education) with full CRUD, availability badges, category pills, and search.
- **Emergency & Civic Contacts**: Priority-sorted quick-dial helplines (`112`, `108`, `100`, `101`, `181`, `1098`, utility & Panchayat placeholders) with category filters and full CRUD.
- **Global Quick Search**: Unified search across residents, services, and civic contacts (`/` keyboard shortcut).
- **Manage Data**: Export residents to CSV, back up/restore full directory JSON, and reset to sample data.

## Project Structure

```text
├── index.html          # App shell (sidebar, topbar, bottom mobile nav, modal & toast regions)
├── css/
│   ├── tokens.css      # Color, typography, spacing, and elevation tokens
│   ├── base.css        # Reset and responsive layout shell
│   └── components.css  # Cards, tables, filters, modals, forms, and toasts
├── js/
│   ├── seed-data.js    # Senjerimalai sample directory data
│   ├── store.js        # localStorage persistence, CRUD, filtering, CSV/JSON export & import
│   ├── ui.js           # Safe escaping, SVG icons, modal, confirm dialog, toast, validators
│   ├── views.js        # Page renderers and add/edit form modals
│   └── app.js          # Hash router, event delegation, and live state updates
└── .gitignore
```

## How to Run

Open `index.html` directly in any modern browser, or serve it locally:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.

> **Note:** Individual resident, shop, and local Panchayat office landline phone numbers in `js/seed-data.js` are fictional placeholders for demonstration. Update them with verified community contacts before live use.
