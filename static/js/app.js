// State Management
let allUpdates = []; // Array of individual parsed updates
let activeCategory = 'all';
let searchQuery = '';
let selectedUpdateId = null;

// DOM Elements
const feedContainer = document.getElementById('feed-container');
const activeFeed = document.getElementById('active-feed');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = refreshBtn.querySelector('.spinner-icon');
const lastUpdatedText = document.getElementById('last-updated-text');
const alertBanner = document.getElementById('alert-banner');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoryFilters = document.getElementById('category-filters');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statChanges = document.getElementById('stat-changes');

// Floating Selection Toolbar Elements
const selectionToolbar = document.getElementById('selection-toolbar');
const selectedItemTitle = document.getElementById('selected-item-title');
const toolbarTweetBtn = document.getElementById('toolbar-tweet-btn');
const toolbarCopyBtn = document.getElementById('toolbar-copy-btn');
const toolbarClearBtn = document.getElementById('toolbar-clear-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const charProgress = document.getElementById('char-progress');
const modalPreviewBadge = document.getElementById('modal-preview-badge');
const modalPreviewDate = document.getElementById('modal-preview-date');
const modalPreviewText = document.getElementById('modal-preview-text');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelTweetBtn = document.getElementById('cancel-tweet-btn');
const postTweetBtn = document.getElementById('post-tweet-btn');

// Circular progress ring setup
const ringRadius = 14;
const ringCircumference = 2 * Math.PI * ringRadius;
charProgress.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
charProgress.style.strokeDashoffset = ringCircumference;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh Action
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Search Box Actions
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? 'flex' : 'none';
        applyFilters();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        applyFilters();
    });

    // Category Pill Actions
    categoryFilters.addEventListener('click', (e) => {
        const pill = e.target.closest('.category-pill');
        if (!pill) return;

        // Update active class
        document.querySelectorAll('.category-pill').forEach(btn => btn.classList.remove('active'));
        pill.classList.add('active');

        activeCategory = pill.dataset.category;
        applyFilters();
    });

    // Reset Filters from Empty State
    resetFiltersBtn.addEventListener('click', resetFilters);

    // Floating Toolbar Action
    toolbarClearBtn.addEventListener('click', deselectCard);
    toolbarCopyBtn.addEventListener('click', copySelectedText);
    toolbarTweetBtn.addEventListener('click', () => {
        const update = allUpdates.find(u => u.id === selectedUpdateId);
        if (update) openTweetComposer(update);
    });

    // Close Banner
    document.getElementById('close-alert-btn').addEventListener('click', () => {
        alertBanner.style.display = 'none';
    });

    // Modal Actions
    closeModalBtn.addEventListener('click', closeTweetComposer);
    cancelTweetBtn.addEventListener('click', closeTweetComposer);
    tweetTextarea.addEventListener('input', updateCharCounter);
    postTweetBtn.addEventListener('click', triggerTweet);

    // Close Modal on clicking backdrop
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetComposer();
    });

    // ESC key events
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeTweetComposer();
            deselectCard();
        }
    });
}

// Fetch notes from Flask API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoadingState(true);
    alertBanner.style.display = 'none';

    try {
        const url = forceRefresh ? '/api/notes?refresh=true' : '/api/notes';
        const response = await fetch(url);
        const data = await response.json();

        if (data.success) {
            processFeedEntries(data.entries);
            
            // Format current local time for "Last updated"
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            lastUpdatedText.textContent = `Last updated: ${timeStr}`;

            if (data.warning) {
                showAlert(data.warning);
            }
        } else {
            throw new Error(data.error || "Failed to load release notes.");
        }
    } catch (err) {
        console.error(err);
        showAlert(`Error: ${err.message}`);
        lastUpdatedText.textContent = 'Connection failed';
        
        // Show empty state if there's no data
        if (allUpdates.length === 0) {
            activeFeed.style.display = 'none';
            emptyState.style.display = 'flex';
        }
    } finally {
        showLoadingState(false);
    }
}

// Show/Hide Loading Screen
function showLoadingState(isLoading) {
    if (isLoading) {
        refreshBtn.disabled = true;
        refreshIcon.classList.add('spinning');
        skeletonLoader.style.display = 'block';
        activeFeed.style.display = 'none';
        emptyState.style.display = 'none';
        deselectCard();
    } else {
        refreshBtn.disabled = false;
        refreshIcon.classList.remove('spinning');
        skeletonLoader.style.display = 'none';
    }
}

// Helper to show banners
function showAlert(message) {
    alertBanner.querySelector('.alert-message').textContent = message;
    alertBanner.style.display = 'flex';
}

// Parse Raw HTML string into structured updates
function processFeedEntries(entries) {
    allUpdates = [];
    let counter = 0;

    entries.forEach(entry => {
        // XML content is raw HTML. We parse it using DOMParser
        const parser = new DOMParser();
        const doc = parser.parseFromString(entry.content_html, 'text/html');
        const body = doc.body;

        let currentUpdate = null;

        // Nodes in the feed HTML represent headings and body paragraphs.
        // We split notes on H3 headings
        Array.from(body.childNodes).forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'H3') {
                if (currentUpdate) {
                    allUpdates.push(currentUpdate);
                }
                counter++;
                currentUpdate = {
                    id: `update-${counter}`,
                    rawId: entry.id,
                    date: entry.title, // Day title (e.g. "June 17, 2026")
                    type: node.textContent.trim(),
                    html: '',
                    text: '',
                    link: entry.link
                };
            } else {
                if (!currentUpdate) {
                    // Fallback in case content starts without an h3 (rare)
                    counter++;
                    currentUpdate = {
                        id: `update-${counter}`,
                        rawId: entry.id,
                        date: entry.title,
                        type: 'General',
                        html: '',
                        text: '',
                        link: entry.link
                    };
                }
                
                if (node.nodeType === Node.ELEMENT_NODE) {
                    currentUpdate.html += node.outerHTML;
                    currentUpdate.text += node.textContent + ' ';
                } else if (node.nodeType === Node.TEXT_NODE) {
                    currentUpdate.html += node.textContent;
                    currentUpdate.text += node.textContent + ' ';
                }
            }
        });

        if (currentUpdate) {
            allUpdates.push(currentUpdate);
        }
    });

    // Clean up texts
    allUpdates.forEach(u => {
        u.text = u.text.replace(/\s+/g, ' ').trim();
        // Standardize categories to lowercase
        u.category = u.type.toLowerCase();
        
        // Some feeds use singular/plural or slightly different names
        if (u.category.includes('feature')) u.category = 'feature';
        if (u.category.includes('announcement')) u.category = 'announcement';
        if (u.category.includes('change')) u.category = 'change';
        if (u.category.includes('issue') || u.category.includes('bug') || u.category.includes('known issue')) u.category = 'issue';
        if (u.category.includes('deprecat')) u.category = 'deprecated';
    });

    updateStats();
    applyFilters();
}

// Calculate and render Statistics
function updateStats() {
    statTotal.textContent = allUpdates.length;
    
    const count = (cat) => allUpdates.filter(u => u.category === cat).length;
    
    statFeatures.textContent = count('feature');
    statAnnouncements.textContent = count('announcement');
    statChanges.textContent = count('change');
}

// Filter and render the cards
function applyFilters() {
    const filtered = allUpdates.filter(update => {
        // Category check
        const matchCategory = activeCategory === 'all' || update.category === activeCategory;
        
        // Search query check
        const matchSearch = !searchQuery || 
                            update.text.toLowerCase().includes(searchQuery) || 
                            update.type.toLowerCase().includes(searchQuery) ||
                            update.date.toLowerCase().includes(searchQuery);

        return matchCategory && matchSearch;
    });

    renderFeed(filtered);
}

// Render filtered cards to UI
function renderFeed(updates) {
    activeFeed.innerHTML = '';
    
    if (updates.length === 0) {
        activeFeed.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }

    emptyState.style.display = 'none';
    activeFeed.style.display = 'block';

    // Group items by date
    const grouped = {};
    updates.forEach(update => {
        if (!grouped[update.date]) {
            grouped[update.date] = [];
        }
        grouped[update.date].push(update);
    });

    // Create DOM structure
    Object.keys(grouped).forEach(date => {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'date-group';

        const headerDiv = document.createElement('div');
        headerDiv.className = 'date-header';
        headerDiv.innerHTML = `
            <h2>${date}</h2>
            <div class="date-line"></div>
        `;
        groupDiv.appendChild(headerDiv);

        grouped[date].forEach(update => {
            const card = document.createElement('div');
            card.className = `update-card ${selectedUpdateId === update.id ? 'selected' : ''}`;
            card.dataset.id = update.id;
            card.dataset.type = update.category;

            // Generate type-specific HTML badge class
            const badgeClass = `badge-${update.category}`;

            card.innerHTML = `
                <div class="card-header">
                    <div class="card-header-left">
                        <span class="type-badge ${badgeClass}">${update.type}</span>
                        <span class="card-date">${update.date}</span>
                    </div>
                    <div class="card-actions">
                        <button class="action-icon-btn copy-btn" title="Copy text" onclick="event.stopPropagation(); copyDirect('${update.id}')">
                            <i class="fa-solid fa-copy"></i>
                        </button>
                        <button class="action-icon-btn tweet-btn" title="Tweet this update" onclick="event.stopPropagation(); tweetDirect('${update.id}')">
                            <i class="fa-brands fa-x-twitter"></i>
                        </button>
                    </div>
                </div>
                <div class="card-content">
                    ${update.html}
                </div>
            `;

            // Select card on click
            card.addEventListener('click', () => {
                selectCard(update.id);
            });

            groupDiv.appendChild(card);
        });

        activeFeed.appendChild(groupDiv);
    });
}

// Select update card
function selectCard(id) {
    // If clicking already selected, toggle it off
    if (selectedUpdateId === id) {
        deselectCard();
        return;
    }

    selectedUpdateId = id;
    
    // Toggle active state in UI
    document.querySelectorAll('.update-card').forEach(card => {
        if (card.dataset.id === id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });

    const update = allUpdates.find(u => u.id === id);
    if (update) {
        // Show selection floating toolbar
        selectedItemTitle.textContent = `${update.type} - ${update.date}`;
        selectionToolbar.style.display = 'block';
    }
}

// Deselect selected card
function deselectCard() {
    selectedUpdateId = null;
    document.querySelectorAll('.update-card').forEach(card => card.classList.remove('selected'));
    selectionToolbar.style.display = 'none';
}

// Copy update details to clipboard
function copySelectedText() {
    if (!selectedUpdateId) return;
    copyDirect(selectedUpdateId);
}

function copyDirect(id) {
    const update = allUpdates.find(u => u.id === id);
    if (!update) return;

    const formattedText = `BigQuery Release Note [${update.date}] (${update.type}):\n${update.text}\n\nSource: ${update.link}`;
    
    navigator.clipboard.writeText(formattedText).then(() => {
        // Show a brief toast/notification
        const btn = document.querySelector(`.update-card[data-id="${id}"] .copy-btn`);
        if (btn) {
            const originalHTML = btn.innerHTML;
            btn.innerHTML = '<i class="fa-solid fa-check" style="color: #10b981;"></i>';
            setTimeout(() => {
                btn.innerHTML = originalHTML;
            }, 1500);
        }
        
        // Also support selection toolbar button status change
        const toolbarBtn = document.getElementById('toolbar-copy-btn');
        if (toolbarBtn && selectedUpdateId === id) {
            const originalText = toolbarBtn.innerHTML;
            toolbarBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            setTimeout(() => {
                toolbarBtn.innerHTML = originalText;
            }, 1500);
        }
    }).catch(err => {
        console.error('Could not copy text: ', err);
    });
}

// Directly trigger X composition for target item
function tweetDirect(id) {
    const update = allUpdates.find(u => u.id === id);
    if (update) {
        openTweetComposer(update);
    }
}

// Open X Tweet Modal
function openTweetComposer(update) {
    // Prep preview details in Modal
    modalPreviewBadge.textContent = update.type;
    modalPreviewBadge.className = `preview-badge badge-${update.category}`;
    modalPreviewDate.textContent = update.date;
    modalPreviewText.textContent = update.text;

    // Create Draft Text
    // Format: "BigQuery Update [Date] (Type): Shortened text... #BigQuery #GoogleCloud Link"
    const hashTags = "#BigQuery #GoogleCloud";
    const header = `BigQuery Update (${update.date}) [${update.type}]: `;
    const link = update.link;
    
    // Calculate space left for description
    // Total: 280. Reserved for: header, link, tags, spaces.
    const reservedChars = header.length + link.length + hashTags.length + 5; // adding safe spacing
    const maxDescLength = 280 - reservedChars;
    
    let description = update.text;
    if (description.length > maxDescLength) {
        description = description.slice(0, maxDescLength - 3) + "...";
    }

    const draftText = `${header}"${description}"\n\n${link} ${hashTags}`;
    
    tweetTextarea.value = draftText;
    updateCharCounter();

    tweetModal.style.display = 'flex';
    tweetTextarea.focus();
    // Scroll cursor to top
    tweetTextarea.setSelectionRange(0, 0);
}

// Close Tweet Modal
function closeTweetComposer() {
    tweetModal.style.display = 'none';
}

// Update Modal Character Counter and circular progress ring
function updateCharCounter() {
    const text = tweetTextarea.value;
    const len = text.length;
    const limit = 280;
    const remaining = limit - len;

    charCounter.textContent = remaining;

    // Handle warning levels
    charCounter.classList.remove('warning', 'danger');
    if (remaining < 0) {
        charCounter.classList.add('danger');
        postTweetBtn.disabled = true;
    } else if (remaining <= 40) {
        charCounter.classList.add('warning');
        postTweetBtn.disabled = false;
    } else {
        postTweetBtn.disabled = false;
    }

    if (len === 0) {
        postTweetBtn.disabled = true;
    }

    // Update Progress Ring
    const percentage = Math.min(len / limit, 1);
    const offset = ringCircumference - (percentage * ringCircumference);
    charProgress.style.strokeDashoffset = offset;

    // Change circle color
    if (remaining < 0) {
        charProgress.style.stroke = '#ef4444'; // Red
    } else if (remaining <= 40) {
        charProgress.style.stroke = '#f59e0b'; // Amber
    } else {
        charProgress.style.stroke = '#1d9bf0'; // Twitter Blue
    }
}

// Open Twitter web intent intent
function triggerTweet() {
    const tweetText = tweetTextarea.value;
    if (tweetText.length > 280) return;

    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(shareUrl, '_blank', 'width=550,height=420');
    closeTweetComposer();
    deselectCard();
}

// Sidebar reset
function resetFilters() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    activeCategory = 'all';
    document.querySelectorAll('.category-pill').forEach(btn => {
        if (btn.dataset.category === 'all') {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    applyFilters();
}
