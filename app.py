import os
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache for the release notes to prevent hitting Google's feeds too frequently
cache = {
    "data": None,
    "last_fetched": None
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        
        # Parse XML
        # Atom namespace: http://www.w3.org/2005/Atom
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(response.content)
        
        entries = []
        for entry_el in root.findall('atom:entry', ns):
            title_el = entry_el.find('atom:title', ns)
            id_el = entry_el.find('atom:id', ns)
            updated_el = entry_el.find('atom:updated', ns)
            
            # Find the alternate link
            link_href = ""
            for l in entry_el.findall('atom:link', ns):
                if l.attrib.get('rel') == 'alternate':
                    link_href = l.attrib.get('href', '')
                    break
            if not link_href:
                # Fallback to the first link found
                l = entry_el.find('atom:link', ns)
                if l is not None:
                    link_href = l.attrib.get('href', '')
            
            content_el = entry_el.find('atom:content', ns)
            
            title = title_el.text.strip() if title_el is not None and title_el.text else ""
            entry_id = id_el.text.strip() if id_el is not None and id_el.text else ""
            updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
            content_html = content_el.text.strip() if content_el is not None and content_el.text else ""
            
            entries.append({
                'id': entry_id,
                'title': title, # This usually contains the date, e.g. "June 17, 2026"
                'updated': updated,
                'link': link_href,
                'content_html': content_html
            })
            
        return {"success": True, "entries": entries}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    # Allow query param ?refresh=true to bypass cache
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or cache["data"] is None:
        result = fetch_and_parse_feed()
        if result["success"]:
            cache["data"] = result["entries"]
            return jsonify(result)
        else:
            # If fetch fails but we have cached data, fall back to cached data
            if cache["data"] is not None:
                return jsonify({
                    "success": True,
                    "entries": cache["data"],
                    "warning": f"Could not refresh feed. Using cached data. Error: {result.get('error')}"
                })
            return jsonify(result), 500
    
    return jsonify({"success": True, "entries": cache["data"]})

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
