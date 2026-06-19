document.addEventListener("DOMContentLoaded", function() {
    console.log("ROFL Monitor Initializing...");
    
    ROFL.UI.init();
    ROFL.Chart.init();
    ROFL.Alarms.init(); 
    ROFL.Socket.connect();
});