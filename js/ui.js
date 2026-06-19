ROFL.UI = (function() {
    const els = {
        freq: document.getElementById('freq-display'),
        status: document.getElementById('status'),
        regionLabel: document.getElementById('region-label'),
        btnPause: document.getElementById('btn-pause'),
        btnReset: document.getElementById('btn-reset'),
        btnClear: document.getElementById('btn-clear'),
        toggleTip: document.getElementById('tooltipToggle'),
        alarmBanner: document.getElementById('alarm-banner'),
        islandingBox: document.getElementById('islanding-overlay'),
        logBody: document.getElementById('log-table-body'),
        btnIslandReset: document.getElementById('btn-island-reset'),
        ufrCells: {}
    };

    return {
        init: function() {
            if (els.regionLabel) els.regionLabel.innerText = ROFL.Config.REGION_NAME.toUpperCase();

            if (els.btnPause) els.btnPause.onclick = () => {
                const isPaused = ROFL.Chart.togglePause();
                this.setPauseState(isPaused);
            };
            if (els.btnReset) els.btnReset.onclick = () => {
                const isPaused = ROFL.Chart.resetView();
                this.setPauseState(isPaused);
            };
            if (els.btnClear) els.btnClear.onclick = () => ROFL.Chart.clearManualLabels();
            if (els.toggleTip) els.toggleTip.onchange = (e) => ROFL.Chart.toggleTooltips(e.target.checked);
            
            // Protection bindings
            if (els.btnIslandReset) els.btnIslandReset.onclick = ROFL.Alarms.manualResetIslanding;
            
            ROFL.Config.UFR_LEVELS.forEach(l => {
                const cell = document.getElementById(`ufr-lvl-${l.id}`);
                if (cell) els.ufrCells[l.id] = cell;
            });
        },

        updateFrequency: function(val) {
            if (!els.freq) return;
            els.freq.innerText = val.toFixed(3);
            if (val < ROFL.Config.FREQ_MIN_LIMIT || val > ROFL.Config.FREQ_MAX_LIMIT) {
                els.freq.style.color = "#ff4444"; 
            } else {
                els.freq.style.color = "#00ffcc"; 
            }
        },

        updateStatus: function(msg, color) {
            if (!els.status) return;
            els.status.innerText = msg;
            els.status.style.color = color;
        },

        setPauseState: function(isPaused) {
            if (!els.btnPause) return;
            if (isPaused) {
                els.btnPause.classList.add('active');
                els.btnPause.innerText = "Resume View";
            } else {
                els.btnPause.classList.remove('active');
                els.btnPause.innerText = "Pause View";
            }
        },

        showAlarmBanner: function(show) {
            if (els.alarmBanner) els.alarmBanner.style.display = show ? 'flex' : 'none';
        },

        showIslanding: function(show) {
            if (els.islandingBox) els.islandingBox.style.display = show ? 'flex' : 'none';
        },

        activateUFR: function(levelId) {
            if (els.ufrCells[levelId]) els.ufrCells[levelId].classList.add('active');
        },

        deactivateUFR: function(levelId) {
            if (els.ufrCells[levelId]) els.ufrCells[levelId].classList.remove('active');
        },

        renderLogs: function(logs) {
            if (!els.logBody) return;
            els.logBody.innerHTML = logs.map(log => {
                let badgeClass = 'info';
                if (log.type.includes('Warning')) badgeClass = 'warn';
                if (log.type.includes('UFR') || log.type.includes('ISLANDING')) badgeClass = 'crit';
                let timeStr = new Date(log.time).toLocaleTimeString('en-GB');
                return `
                <tr>
                    <td>${timeStr}</td>
                    <td><span class="badge ${badgeClass}">${log.type}</span></td>
                    <td class="snapshot-cell">${log.val}</td>
                </tr>`;
            }).join('');
        }
    };
})();