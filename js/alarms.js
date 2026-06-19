ROFL.Alarms = (function() {
    let state = {
        warningActive: false,
        ufrLevels: new Array(ROFL.Config.UFR_LEVELS.length).fill(false),
        islanding: false
    };
    
    let eventLogs = [];
    let audioCtx = null;

    function initAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function playBeep() {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sawtooth';
        osc.frequency.value = 440; // 440Hz (A4)
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime); // Volume 10%
        osc.start();
        osc.stop(audioCtx.currentTime + 1.5); // Beep for 1.5 seconds
    }

    function addLog(timestamp, type, freqValue) {
        const entry = {
            id: Date.now(),
            time: timestamp,
            type: type,
            val: freqValue.toFixed(3) + " Hz"
        };
        
        eventLogs.unshift(entry);
        if (eventLogs.length > 100) eventLogs.pop();
        
        ROFL.UI.renderLogs(eventLogs);
    }

    return {
        init: function() {
            // Wait for ANY click on the page to unlock audio context
            document.body.addEventListener('click', initAudio, { once: true });
        },

        process: function(timestamp, freq) {
            // 1. EARLY WARNING (< 49.5 Hz)
            if (freq <= ROFL.Config.ALARM_WARNING_THRESH) {
                if (!state.warningActive) {
                    state.warningActive = true;
                    addLog(timestamp, "⚠️ Low Frequency Warning", freq);
                    playBeep();
                    ROFL.UI.showAlarmBanner(true);
                }
            } else {
                if (state.warningActive) {
                    state.warningActive = false;
                    addLog(timestamp, "✅ Warning Recovered", freq);
                    ROFL.UI.showAlarmBanner(false);
                }
            }

            // 2. UFR LEVELS
            ROFL.Config.UFR_LEVELS.forEach((level, index) => {
                if (freq <= level.val) {
                    if (!state.ufrLevels[index]) {
                        state.ufrLevels[index] = true;
                        addLog(timestamp, `⚡ UFR Level ${level.id} Activated`, freq);
                        ROFL.UI.activateUFR(level.id);
                    }
                } else {
                    if (state.ufrLevels[index]) {
                        state.ufrLevels[index] = false;
                        ROFL.UI.deactivateUFR(level.id);
                    }
                }
            });

            // 3. ISLANDING (< 48.0 Hz)
            if (freq <= ROFL.Config.ISLANDING_THRESH) {
                if (!state.islanding) {
                    state.islanding = true;
                    addLog(timestamp, "💀 ISLANDING SCHEME ACTIVATED", freq);
                    ROFL.UI.showIslanding(true);
                    playBeep(); // Beep on islanding too
                }
            } 
            else if (state.islanding && freq > ROFL.Config.ISLANDING_RESET_THRESH) {
                state.islanding = false;
            }
        },

        manualResetIslanding: function() {
            ROFL.UI.showIslanding(false);
            addLog(new Date().toISOString(), "ℹ️ Islanding Manually Reset", 0);
        }
    };
})();