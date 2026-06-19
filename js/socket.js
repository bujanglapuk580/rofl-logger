ROFL.Socket = (function() {
    let socket;

    return {
        connect: function() {
            ROFL.UI.updateStatus("Loading History...", "#888");
            
            fetch(ROFL.Config.getApiUrl())
                .then(r => r.json())
                .then(data => {
                    if (data.length > 0) {
                        const x = data.map(d => new Date(d.timestamp));
                        const y = data.map(d => d.value);
                        ROFL.Chart.loadHistory(x, y);
                    }
                    this._startWs();
                })
                .catch(e => {
                    console.error("History failed", e);
                    this._startWs();
                });
        },

        _startWs: function() {
            ROFL.UI.updateStatus("Connecting to Stream...", "#888");
            socket = new WebSocket(ROFL.Config.getWsUrl());

            socket.onopen = () => ROFL.UI.updateStatus("● Live Stream Active", "#00ffcc");
            
            socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    const val = parseFloat(data.value);
                    
                    // 1. Update UI & Chart
                    ROFL.UI.updateFrequency(val);
                    ROFL.Chart.update(data.timestamp, val);
                    
                    // 2. Chart Ripple Labels
                    const eventLabel = ROFL.Events.process(data.timestamp, val);
                    if (eventLabel) {
                        ROFL.Chart.addAutoLabel(eventLabel);
                    }

                    // 3. PROTECTION LOGIC (Single Value)
                    ROFL.Alarms.process(data.timestamp, val);

                } catch (e) { console.error(e); }
            };

            socket.onclose = () => {
                ROFL.UI.updateStatus("Disconnected. Retrying...", "#ff4444");
                setTimeout(() => this._startWs(), 3000);
            };
        }
    };
})();