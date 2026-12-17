/* =========================================================
   EliteGaming — PS2 Game Collection Logic
   ========================================================= */

const introScreen = document.getElementById('introScreen');
const introLeft   = document.getElementById('introLeft');
const introRight  = document.getElementById('introRight');
const introImage  = document.getElementById('introImage');
const mainApp     = document.getElementById('mainApp');

const gamesContainer = document.getElementById('gamesContainer');
const searchInput    = document.getElementById('searchInput');
const filterTabs     = document.querySelectorAll('.filter-tab');
const sortSelect     = document.getElementById('sortSelect');

const storageLabel  = document.getElementById('storage');
const barPercent    = document.getElementById('barPercent');
const progressBar   = document.getElementById('progressBar');
const dashBar       = document.getElementById('dashBar');

const driveBtn      = document.getElementById('driveBtn');
const requestBtn    = document.getElementById('sendGamesBtn');
const clearBtn      = document.getElementById('clearSelection');

const pricesModal   = document.getElementById('pricesModal');
const requestModal  = document.getElementById('requestModal');
const requestOptions = document.querySelectorAll('.request-option');
const closeBtns     = document.querySelectorAll('[data-close]');

const videoModal    = document.getElementById('videoModal');

const toast = document.getElementById('toast');

/* ---------------- DRIVES & THRESHOLDS ----------------
   - Set `enabled: true` to allow users to choose the drive,
     or `enabled: false` to turn it OFF so users cannot choose it.
   - `limit` is the hidden usable GB limit used for calculation.
   ------------------------------------------------------- */
const DRIVES = [
    { id: 'flash16',  label: 'Flash 16GB',  limit: 14,    color: 'linear-gradient(90deg, #00c853, #69f0ae)', capacity: 16,   enabled: true },
    { id: 'flash32',  label: 'Flash 32GB',  limit: 28,    color: 'linear-gradient(90deg, #26a69a, #80cbc4)', capacity: 32,   enabled: true },
    { id: 'flash40',  label: 'Flash 40GB',  limit: 36,    color: 'linear-gradient(90deg, #29b6f6, #81d4fa)', capacity: 40,   enabled: true },
    { id: 'flash64',  label: 'Flash 64GB',  limit: 58,    color: 'linear-gradient(90deg, #4CAF50, #8BC34A)', capacity: 64,   enabled: true },
    { id: 'hard250',  label: 'Hard 250GB',  limit: 230,   color: 'linear-gradient(90deg, #00b4ff, #0066ff)', capacity: 250,  enabled: true },
    { id: 'hard320',  label: 'Hard 320GB',  limit: 297.5, color: 'linear-gradient(90deg, #FFA500, #FF8C00)', capacity: 320,  enabled: true },
    { id: 'hard500',  label: 'Hard 500GB',  limit: 464,   color: 'linear-gradient(90deg, #ff6b6b, #ff4444)', capacity: 500,  enabled: true },
    { id: 'hard1000', label: 'Hard 1TB',    limit: 930,   color: 'linear-gradient(90deg, #ab47bc, #7b1fa2)', capacity: 1000, enabled: true }
];

// Change this ID anytime to set which enabled drive starts selected by default
const DEFAULT_DRIVE_ID = 'hard250';

function getEnabledDrives() {
    return DRIVES.filter(d => d.enabled !== false);
}

function getInitialDriveId() {
    const enabled = getEnabledDrives();
    if (enabled.length === 0) return '';
    const foundDefault = enabled.find(d => d.id === DEFAULT_DRIVE_ID);
    return foundDefault ? foundDefault.id : enabled[0].id;
}

/* ---------------- STATE ---------------- */
let selectedGames   = [];
let currentFilter   = 'all';
let currentSort     = 'default';
let searchTerm      = '';
let selectedDriveId = getInitialDriveId();

function syncSelectedDrive() {
    const enabled = getEnabledDrives();
    if (enabled.length === 0) {
        selectedDriveId = '';
        return;
    }
    const stillValid = enabled.some(d => d.id === selectedDriveId);
    if (!stillValid) {
        selectedDriveId = getInitialDriveId();
    }
}

/* ---------------- INTRO ---------------- */
window.addEventListener('load', () => {
    const imgSrc = introImage.getAttribute('src');
    introLeft.style.backgroundImage  = `url('${imgSrc}')`;
    introRight.style.backgroundImage = `url('${imgSrc}')`;

    syncSelectedDrive();
    initDriveSelector();

    setTimeout(() => {
        introScreen.classList.add('split');
        setTimeout(() => {
            introScreen.style.opacity = '0';
            setTimeout(() => {
                introScreen.classList.add('hidden');
                mainApp.classList.remove('hidden');
                renderGames();
                updateSummary();
                adjustGamesTop();
            }, 400);
        }, 1400);
    }, 1600);
});

/* ---------------- ADJUST TOP ---------------- */
function adjustGamesTop() {
    const stickyTop = document.querySelector('.sticky-top');
    const gamesSection = document.querySelector('.games-container');
    if (stickyTop && gamesSection) {
        gamesSection.style.marginTop = (stickyTop.offsetHeight + 16) + 'px';
    }
}
window.addEventListener('resize', adjustGamesTop);

/* ---------------- HELPERS ---------------- */
function getGameName(path) {
    let name = path.split('/').pop();
    name = name.substring(0, name.lastIndexOf('.'));
    name = name.replace(/[_-]/g, ' ');
    return name.replace(/\b\w/g, l => l.toUpperCase());
}

function getTotalSize() {
    let total = 0;
    selectedGames.forEach(img => {
        const g = games.find(x => x.image === img);
        if (g) total += Number(g.size);
    });
    return total;
}

function showToast(text, type = 'success') {
    toast.textContent = text;
    toast.classList.remove('hidden');
    toast.classList.add('show');
    toast.style.background = type === 'error'
        ? 'linear-gradient(135deg, #ff2d55, #cc0033)'
        : 'linear-gradient(135deg, #00b4ff, #6b3fff)';
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 400);
    }, 2200);
}

/* ---------------- DRIVE INFO ---------------- */
function getCurrentDriveInfo() {
    syncSelectedDrive();
    const enabled = getEnabledDrives();
    if (enabled.length === 0) {
        return { label: 'ناچالاک', limit: 0, color: 'linear-gradient(90deg, #ff0000, #cc0000)', capacity: 0 };
    }
    return enabled.find(d => d.id === selectedDriveId) || enabled[0];
}

function getActiveLimit() {
    return getCurrentDriveInfo().limit;
}

/* ---------------- DYNAMIC DRIVE SELECTOR ---------------- */
let driveSelectModal = null;

function initDriveSelector() {
    storageLabel.style.cursor = 'pointer';
    storageLabel.style.textDecoration = 'underline';
    storageLabel.title = 'کلیك بکە بۆ هەڵبژاردنی فلاش یان هارد';

    driveSelectModal = document.createElement('div');
    driveSelectModal.id = 'driveSelectModal';
    driveSelectModal.className = 'modal-overlay hidden';
    driveSelectModal.innerHTML = `
        <div class="modal-content" style="max-width:340px; text-align:center; padding:20px; border-radius:16px; background:#151822; color:#fff; border:1px solid rgba(255,255,255,0.12);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                <h3 style="margin:0; font-size:17px;">هەڵبژاردنی فلاش / هارد</h3>
                <button type="button" id="closeDriveSelect" style="background:none; border:none; color:#fff; font-size:20px; cursor:pointer;">✕</button>
            </div>
            <div id="driveOptionsList" style="display:flex; flex-direction:column; gap:8px;"></div>
        </div>
    `;
    document.body.appendChild(driveSelectModal);

    renderDriveOptions();

    storageLabel.addEventListener('click', (e) => {
        e.stopPropagation();
        syncSelectedDrive();
        renderDriveOptions();
        driveSelectModal.classList.remove('hidden');
    });

    document.getElementById('closeDriveSelect').addEventListener('click', () => {
        driveSelectModal.classList.add('hidden');
    });
    driveSelectModal.addEventListener('click', (e) => {
        if (e.target === driveSelectModal) driveSelectModal.classList.add('hidden');
    });
}

function renderDriveOptions() {
    const listEl = document.getElementById('driveOptionsList');
    if (!listEl) return;
    listEl.innerHTML = '';

    const enabledDrives = getEnabledDrives();

    if (enabledDrives.length === 0) {
        listEl.innerHTML = `<div style="opacity:0.75; padding:12px;">هیچ فلاش یان هاردێک چالاک نییە</div>`;
        return;
    }

    enabledDrives.forEach(drive => {
        const isActive = selectedDriveId === drive.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.cssText = `
            display:flex; justify-content:center; align-items:center;
            padding:11px 14px; border-radius:10px; cursor:pointer; font-size:14px;
            border: 1px solid ${isActive ? '#00b4ff' : 'rgba(255,255,255,0.12)'};
            background: ${isActive ? 'rgba(0,180,255,0.18)' : 'rgba(255,255,255,0.05)'};
            color:#fff;
        `;
        btn.textContent = drive.label;

        btn.addEventListener('click', () => {
            const total = getTotalSize();
            if (total > drive.limit) {
                showToast(`یاریە هەڵبژێردراوەکان لەم قەبارەیە زیاترن`, 'error');
                return;
            }
            selectedDriveId = drive.id;
            updateSummary();
            renderGames();
            driveSelectModal.classList.add('hidden');
            showToast(`${drive.label} هەڵبژێردرا`);
        });

        listEl.appendChild(btn);
    });
}

/* ---------------- FILTER + SORT ---------------- */
function getFilteredSortedGames() {
    let list = [...games];

    if (currentFilter === 'selected') {
        list = list.filter(g => selectedGames.includes(g.image));
    }

    if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        list = list.filter(g => getGameName(g.image).toLowerCase().includes(term));
    }

    if (currentSort === 'name-asc') {
        list.sort((a, b) => getGameName(a.image).localeCompare(getGameName(b.image)));
    } else if (currentSort === 'name-desc') {
        list.sort((a, b) => getGameName(b.image).localeCompare(getGameName(a.image)));
    } else if (currentSort === 'size-asc') {
        list.sort((a, b) => a.size - b.size);
    } else if (currentSort === 'size-desc') {
        list.sort((a, b) => b.size - a.size);
    }

    return list;
}

/* ---------------- RENDER ---------------- */
function renderGames() {
    gamesContainer.innerHTML = '';
    const list = getFilteredSortedGames();
    const totalSelected = getTotalSize();
    const activeLimit = getActiveLimit();
    const isVideosMode = currentFilter === 'videos';

    if (list.length === 0) {
        gamesContainer.innerHTML = `<div class="empty-msg">هیچ یاریەک نەدۆزرایەوە</div>`;
        return;
    }

    list.forEach(game => {
        const isSelected     = selectedGames.includes(game.image);
        const potentialTotal = totalSelected + game.size;
        const canSelect      = isSelected || (potentialTotal <= activeLimit);
        const videoAvailable = (typeof hasVideo === 'function') && hasVideo(game.image);

        const isDisabled = isVideosMode ? !videoAvailable : !canSelect;

        /* Video badge + red border ONLY inside the Videos tab */
        const showVideoStyle = isVideosMode && videoAvailable;

        const card = document.createElement('div');
        card.className = 'game-card';
        if (isSelected && !isVideosMode) card.classList.add('selected');
        if (isDisabled) card.classList.add('disabled');
        if (showVideoStyle) card.classList.add('has-video');

        card.innerHTML = `
            ${showVideoStyle ? '<div class="video-badge">▶</div>' : ''}
            <div class="game-img-wrap">
                <img src="${game.image}" loading="lazy" alt="${getGameName(game.image)}">
            </div>
            <div class="game-info">
                <div class="game-name" title="${getGameName(game.image)}">${getGameName(game.image)}</div>
                <div class="game-size">${Number(game.size).toFixed(2)}GB</div>
            </div>
        `;

        if (isDisabled) {
            const tag = document.createElement('div');
            tag.className = 'full-tag';
            tag.textContent = isVideosMode ? 'بێ ڤیدیۆ' : 'پڕە';
            card.insertBefore(tag, card.firstChild);
        }

        card.addEventListener('click', () => {
            if (isVideosMode) {
                if (!videoAvailable) {
                    showToast('ڤیدیۆ بۆ ئەم یاریە بەردەست نییە', 'error');
                    return;
                }
                openVideo(game.image);
                return;
            }
            if (isDisabled) {
                showToast('بۆشایی تەواو بووە', 'error');
                return;
            }
            toggleGame(game.image);
        });

        gamesContainer.appendChild(card);
    });
}

/* ---------------- TOGGLE ---------------- */
function toggleGame(image) {
    const game = games.find(g => g.image === image);
    if (!game) return;

    const activeLimit = getActiveLimit();
    const drive = getCurrentDriveInfo();

    if (selectedGames.includes(image)) {
        selectedGames = selectedGames.filter(i => i !== image);
    } else {
        const total = getTotalSize();
        if (total + game.size > activeLimit) {
            showToast(`بۆشایی ${drive.label} پڕە`, 'error');
            return;
        }
        selectedGames.push(image);
    }

    updateSummary();
    renderGames();
}

/* ---------------- SUMMARY ---------------- */
function updateSummary() {
    const total = getTotalSize();
    const drive = getCurrentDriveInfo();

    storageLabel.textContent = drive.label;

    let pct = drive.limit > 0 ? (total / drive.limit) * 100 : 0;
    if (pct > 100) pct = 100;
    if (pct < 0) pct = 0;

    progressBar.style.width = pct + '%';
    progressBar.style.background = drive.color;
    barPercent.textContent = pct.toFixed(1) + '% USED';

    dashBar.classList.remove('warn', 'danger');
    if (pct >= 95) dashBar.classList.add('danger');
    else if (pct >= 75) dashBar.classList.add('warn');

    requestBtn.disabled = selectedGames.length === 0;
}

/* ---------------- MODALS ---------------- */
driveBtn.addEventListener('click', () => {
    pricesModal.classList.remove('hidden');
});

requestBtn.addEventListener('click', () => {
    if (selectedGames.length === 0) {
        showToast('تکایە یاریەکان دیاری بکە', 'error');
        return;
    }
    requestModal.classList.remove('hidden');
});

/* ---------------- REQUEST MESSAGE (names A→Z) ---------------- */
function buildRequestMessage() {
    const names = selectedGames.map(img => {
        const g = games.find(x => x.image === img);
        return g ? getGameName(g.image) : '';
    }).filter(Boolean);

    // Sort names alphabetically A → Z
    names.sort((a, b) => a.localeCompare(b));

    const total = getTotalSize();
    const count = selectedGames.length;
    const drive = getCurrentDriveInfo();

    let message = names.join('\n');
    message += `\n\n${drive.label}\nئەو یاریانەم دەوێ بە کۆدی ${total.toFixed(2)}.${count}`;
    return message;
}

requestOptions.forEach(opt => {
    opt.addEventListener('click', () => {
        const action = opt.dataset.action;
        const message = buildRequestMessage();

        if (action === 'copy') {
            navigator.clipboard.writeText(message).then(() => {
                showToast('داواکاری کۆپی کرا!');
                requestModal.classList.add('hidden');
            }).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = message;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                showToast('داواکاری کۆپی کرا!');
                requestModal.classList.add('hidden');
            });
        } else if (action === 'wa1') {
            window.open(`https://wa.me/9647501238780?text=${encodeURIComponent(message)}`, '_blank');
            requestModal.classList.add('hidden');
        } else if (action === 'wa2') {
            window.open(`https://wa.me/9647518979796?text=${encodeURIComponent(message)}`, '_blank');
            requestModal.classList.add('hidden');
        }
    });
});

/* ---------------- CLEAR ---------------- */
clearBtn.addEventListener('click', () => {
    if (selectedGames.length === 0) return;
    if (!confirm('هەموو یاریە دیاریکراوەکان بسڕدرێنەوە؟')) return;
    selectedGames = [];
    updateSummary();
    renderGames();
    showToast('هەڵبژاردن سڕدرایەوە');
});

/* ---------------- SEARCH / FILTER / SORT ---------------- */
searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderGames();
});

filterTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        filterTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentFilter = tab.dataset.filter;
        renderGames();
    });
});

sortSelect.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderGames();
});

/* ---------------- CLOSE MODALS ---------------- */
closeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const overlay = btn.closest('.modal-overlay');
        if (!overlay) return;
        if (overlay.id === 'videoModal' && typeof closeVideo === 'function') {
            closeVideo();
        } else {
            overlay.classList.add('hidden');
        }
    });
});

[pricesModal, requestModal].forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
    });
});

if (videoModal) {
    videoModal.addEventListener('click', (e) => {
        if (e.target === videoModal && typeof closeVideo === 'function') closeVideo();
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        pricesModal.classList.add('hidden');
        requestModal.classList.add('hidden');
        if (driveSelectModal) driveSelectModal.classList.add('hidden');
        if (videoModal && !videoModal.classList.contains('hidden') && typeof closeVideo === 'function') {
            closeVideo();
        }
    }
});

/* ---------------- INIT ---------------- */
updateSummary();
