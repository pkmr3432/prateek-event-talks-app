# BQ Tracker: BigQuery Release Notes Dashboard

A modern, responsive dashboard to parse, view, categorize, and filter Google Cloud BigQuery release updates. This application parses the official Google RSS/Atom feed and divides it into filterable categories like Features, Announcements, Changes, Issues, and Deprecations with local caching.

---

## 🚀 Features

*   **Live XML Aggregation:** Automatically requests Google's official XML feed and converts elements on-the-fly.
*   **In-Memory Server-Side Caching:** Stores fetched entries to prevent feed rate-limiting and enhance response times.
*   **Dynamic DOM Parsing:** Inspects raw HTML nodes to break releases down by custom headers (`<h3>`).
*   **Aesthetic UI Interface:** Beautiful dark-theme layout with micro-animations, glassmorphic accents, and statistics badges.
*   **Advanced Client Filtering:** Interactive search bar combined with category filter pills (Features, Announcements, Changes, Issues, Deprecated).
*   **Social Toolkit:** Select individual release cards to copy contents to the clipboard or share directly via a custom Twitter composer preview.

---

## 🛠️ Tech Stack

*   **Backend:** Python 3.x, Flask, Requests, ElementTree XML
*   **Frontend:** Vanilla Javascript (ES6), CSS3 Variables & Flexbox, HTML5
*   **Design & Icons:** Google Fonts (Outfit, Fira Code), FontAwesome Icons

---

## 📂 File Structure

```text
bq-releases-notes/
│
├── app.py                # Flask Backend (Feed fetching, caching, API endpoints)
├── README.md             # Documentation (This file)
│
├── templates/
│   └── index.html        # Main HTML UI Structure
│
└── static/
    ├── css/
    │   └── style.css     # Premium styling, variables, dark mode styling
    └── js/
        └── app.js        # State management, HTML parsing, filter actions
```

---

## ⚙️ Installation & Setup

1.  **Clone the workspace** and navigate into the root directory:
    ```bash
    cd bq-releases-notes
    ```

2.  **Activate virtual environment** and install dependency libraries:
    ```bash
    # Create environment (if not already present)
    python3 -m venv venv
    
    # Activate environment
    source venv/bin/activate
    
    # Install dependencies
    pip install flask requests
    ```

3.  **Run the Flask application**:
    ```bash
    python app.py
    ```

4.  **Open in Browser**:
    Navigate to `http://localhost:5000` to interact with the dashboard.

---

## 💡 How It Works

1.  **Backend Fetch:** The backend processes request responses using the `/api/notes` endpoint.
2.  **Content Separation:** Google's release entries contain multiple updates inside a single RSS description payload. The client-side JS parses these updates at the `<h3>` headers to create modular, individual cards.
3.  **Local Storage and Reloads:** The system remembers your selections and tracks last update timestamps.
