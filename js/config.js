window.ROFL = window.ROFL || {};

ROFL.Config = {
    SERVER_IP: "10.33.70.60",
    WS_PORT: 8765,
    HTTP_PORT: 8000,
    
    // System Name
    REGION_NAME: "GI Sumbawa",

    // Chart Settings
    TIME_WINDOW_MINUTES: 10,
    FREQ_MIN_LIMIT: 49.800,
    FREQ_MAX_LIMIT: 51.000,
    
    // Ripple Event Detection
    EVENT_LOW_THRESH: 49.800, 
    EVENT_HIGH_THRESH: 50.030,
    EVENT_WINDOW_MS: 10000,

    // --- PROTECTION THRESHOLDS ---
    ALARM_WARNING_THRESH: 49.500,  // < 49.50 Hz = Alarm
    ISLANDING_THRESH: 48.000,      // < 48.00 Hz = Islanding
    ISLANDING_RESET_THRESH: 49.000, 

    // UFR Levels
    UFR_LEVELS: [
        { id: 1, val: 49.200 },
        { id: 2, val: 49.000 },
        { id: 3, val: 48.800 },
        { id: 4, val: 48.600 },
        { id: 5, val: 48.400 },
        { id: 6, val: 48.200 }
    ],

    getWsUrl: function() { 
        if (window.location.hostname === this.SERVER_IP || window.location.hostname === "localhost") {
            // Local network access
            return `ws://${this.SERVER_IP}:${this.WS_PORT}`;
        } else {
            // Cloudflare tunnel access via internet
            return `wss://${window.location.host}/ws`;
        }
    },
    
    getApiUrl: function() { 
        if (window.location.hostname === this.SERVER_IP || window.location.hostname === "localhost") {
            // Local network access
            return `http://${this.SERVER_IP}:${this.HTTP_PORT}/history`;
        } else {
            // Cloudflare tunnel access via internet
            return `https://${window.location.host}/history`;
        }
    }
};