ROFL.Events = (function() {
    let currentEvent = null;

    // Fix Date Parsing for Industrial Browsers
    function parseSafeDate(timestamp) {
        let safeStr = timestamp.replace(" ", "T"); 
        if (safeStr.length > 23) safeStr = safeStr.substring(0, 23);
        const ms = new Date(safeStr).getTime();
        return isNaN(ms) ? null : { ms: ms, str: timestamp };
    }

    return {
        // Returns an label object OR null
        process: function(timestamp, value) {
            const timeData = parseSafeDate(timestamp);
            if (!timeData) return null;

            const isLow = value < ROFL.Config.EVENT_LOW_THRESH;
            const isHigh = value > ROFL.Config.EVENT_HIGH_THRESH;

            // 1. Ongoing Event Logic
            if (currentEvent) {
                // Check if time expired
                if (timeData.ms - currentEvent.startTime > ROFL.Config.EVENT_WINDOW_MS) {
                    const labelToCommit = currentEvent;
                    currentEvent = null; // Reset
                    return labelToCommit; // Send back to be drawn
                } 
                // Update "Worst Value" tracking
                else {
                    if ((currentEvent.type === 'low' && value < currentEvent.worstVal) ||
                        (currentEvent.type === 'high' && value > currentEvent.worstVal)) {
                        currentEvent.worstVal = value;
                        currentEvent.worstTime = timestamp;
                    }
                }
            } 
            // 2. New Event Start
            else if (isLow || isHigh) {
                currentEvent = {
                    type: isLow ? 'low' : 'high',
                    startTime: timeData.ms,
                    worstVal: value,
                    worstTime: timestamp
                };
            }
            return null; // Nothing to draw yet
        }
    };
})();