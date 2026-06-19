ROFL.Chart = (function() {
    const divId = 'chart-container';
    let plotDiv;
    let tooltipEl;
    
    // State
    let manualAnnotations = [];
    let isPaused = false;
    let isTooltipEnabled = true;
    let activeWindowMs = ROFL.Config.TIME_WINDOW_MINUTES * 60000;
    
    const ZOOM_RATE = 0.1;

    return {
        init: function() {
            plotDiv = document.getElementById(divId);
            this._createTooltipElement();

            const now = new Date();
            const startWin = new Date(now.getTime() - activeWindowMs);

            const trace = {
                x: [], y: [], mode: 'lines',
                line: { color: '#00ffcc', width: 2 },
                fill: 'tozeroy', fillcolor: 'rgba(0, 255, 204, 0.05)',
                type: 'scatter', name: 'Frequency', 
                hoverinfo: 'none'
            };

            const layout = {
                paper_bgcolor: '#222', plot_bgcolor: '#222',
                font: { color: '#ddd' },
                margin: { l: 60, r: 20, t: 40, b: 40 },
                xaxis: { 
                    type: 'date', range: [startWin, now], 
                    gridcolor: '#333', title: 'Time',
                    showspikes: true,
                    spikemode: 'across',
                    spikesnap: 'data',
                    spikedash: 'solid',
                    spikethickness: 1,
                    spikecolor: 'rgba(255, 255, 255, 0.2)'
                },
                yaxis: { 
                    range: [49.0, 51.0], gridcolor: '#333', 
                    zerolinecolor: '#444', title: 'Frequency (Hz)',
                    fixedrange: false 
                },
                hovermode: 'x',
                hoverdistance: -1,
                spikedistance: -1,
                annotations: []
            };

            Plotly.newPlot(plotDiv, [trace], layout, { responsive: true, displayModeBar: true, displaylogo: false });

            // --- EVENT LISTENERS ---
            
            // 1. DUAL ORIENTATION CLICK LOGIC
            plotDiv.on('plotly_click', (data) => {
                if (data && data.points && data.points[0]) {
                    const p = data.points[0];
                    // Check if CTRL key was pressed during the click
                    const isCtrl = data.event && data.event.ctrlKey;
                    
                    // isCtrl = true  -> Label ABOVE trendline (Arrow points DOWN)
                    // isCtrl = false -> Label BELOW trendline (Arrow points UP)
                    this.addManualLabel(p.x, p.y, isCtrl);
                }
            });

            // 2. Custom Tooltip Content
            plotDiv.on('plotly_hover', (data) => {
                if (!isTooltipEnabled || !data.points || !data.points[0]) return;
                
                const p = data.points[0];
                const timeStr = new Date(p.x).toLocaleTimeString('en-GB', { hour12: false }) + 
                                "." + new Date(p.x).getMilliseconds().toString().padStart(3, '0');
                
                tooltipEl.innerHTML = `
                    <div class="tt-time">${timeStr}</div>
                    <div class="tt-main">
                        <span class="tt-val">${p.y.toFixed(3)}</span>
                        <span class="tt-unit">Hz</span>
                    </div>
                `;
                tooltipEl.style.display = 'block';
            });

            plotDiv.on('plotly_unhover', () => {
                tooltipEl.style.display = 'none';
            });

            // 3. Tooltip Following
            plotDiv.addEventListener('mousemove', (e) => {
                if (!isTooltipEnabled || tooltipEl.style.display === 'none') return;
                tooltipEl.style.left = e.clientX + 'px';
                tooltipEl.style.top = e.clientY + 'px';
            });

            // 4. Custom Zoom
            this._attachZoomHandler();
        },

        _createTooltipElement: function() {
            tooltipEl = document.createElement('div');
            tooltipEl.className = 'custom-tooltip';
            document.body.appendChild(tooltipEl);
        },

        _attachZoomHandler: function() {
            plotDiv.addEventListener('wheel', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();

                const zoomFactor = ev.deltaY > 0 ? (1 + ZOOM_RATE) : (1 - ZOOM_RATE);
                const layout = plotDiv._fullLayout;
                const margin = layout.margin;
                const plotWidth = layout.width - margin.l - margin.r;
                const plotHeight = layout.height - margin.t - margin.b;
                
                const mouseX = Math.max(0, Math.min(1, (ev.offsetX - margin.l) / plotWidth));
                const mouseY = Math.max(0, Math.min(1, (ev.offsetY - margin.t) / plotHeight));

                const update = {};

                if (ev.ctrlKey) { 
                    const xaxis = layout.xaxis;
                    const min = new Date(xaxis.range[0]).getTime();
                    const max = new Date(xaxis.range[1]).getTime();
                    const newRange = this._calcZoom(min, max, mouseX, zoomFactor);
                    
                    activeWindowMs = newRange[1] - newRange[0];
                    update['xaxis.range'] = [new Date(newRange[0]), new Date(newRange[1])];
                } else { 
                    const yaxis = layout.yaxis;
                    const newRange = this._calcZoom(yaxis.range[0], yaxis.range[1], 1 - mouseY, zoomFactor);
                    update['yaxis.range'] = newRange;
                }
                Plotly.relayout(plotDiv, update);
            }, { passive: false });
        },

        _calcZoom: function(min, max, ratio, factor) {
            const center = min + (max - min) * ratio;
            return [
                center - (center - min) * factor,
                center + (max - center) * factor
            ];
        },

        update: function(timeStr, value) {
            const timeObj = new Date(timeStr);
            Plotly.extendTraces(plotDiv, { x: [[timeObj]], y: [[value]] }, [0]);

            if (!isPaused) {
                const olderTime = new Date(timeObj.getTime() - activeWindowMs);
                Plotly.relayout(plotDiv, { 'xaxis.range': [olderTime, timeObj] });
            }

            if(plotDiv.data[0].x.length > 35000) Plotly.relayout(plotDiv, {}); 
        },

        loadHistory: function(x, y) {
            Plotly.deleteTraces(plotDiv, 0);
            Plotly.addTraces(plotDiv, {
                x: x, y: y, mode: 'lines',
                line: { color: '#00ffcc', width: 2 },
                fill: 'tozeroy', fillcolor: 'rgba(0, 255, 204, 0.05)',
                hoverinfo: 'none'
            });
            const last = x[x.length-1];
            const start = new Date(last.getTime() - activeWindowMs);
            Plotly.relayout(plotDiv, { 'xaxis.range': [start, last] });
        },

        // --- UPDATED MANUAL LABEL FUNCTION ---
        addManualLabel: function(timeVal, freqVal, isAbove) {
            const timeStr = new Date(timeVal).toLocaleTimeString('en-GB', { hour12: false });
            
            // CONFIGURATION FOR ORIENTATION
            // If Above (CTRL): ay is negative (Text moves Up, Arrow points Down)
            // If Below (Normal): ay is positive (Text moves Down, Arrow points Up)
            const yOffset = isAbove ? -50 : 50; 
            
            const ann = {
                x: timeVal, 
                y: freqVal, 
                xref: 'x', 
                yref: 'y',
                text: `<b>${freqVal.toFixed(3)}</b><br><span style="font-size:10px">${timeStr}</span>`,
                showarrow: true, 
                arrowhead: 2, 
                arrowsize: 1,
                arrowwidth: 2,
                // slight x-offset to avoid obscuring the vertical guideline
                ax: 20, 
                // Dynamic y-offset based on click type
                ay: yOffset, 
                bgcolor: 'rgba(255,255,255,0.9)', 
                bordercolor: '#ccc', 
                font: { color: '#000' }
            };
            
            manualAnnotations.push(ann);
            this._appendAnn(ann);
        },

        addAutoLabel: function(event) {
            const color = event.type === 'high' ? '#ff9900' : '#ff4444';
            const ay = event.type === 'high' ? -40 : 40;
            const ann = {
                x: event.worstTime, y: event.worstVal, xref: 'x', yref: 'y',
                text: `${event.worstVal.toFixed(3)}`,
                showarrow: true, arrowhead: 2, ax: 0, ay: ay,
                bgcolor: '#222', bordercolor: color, font: { color: color }
            };
            this._appendAnn(ann);
        },

        clearManualLabels: function() {
            manualAnnotations = [];
            alert("Labels cleared. (Refresh view to see effect)");
        },

        togglePause: function() {
            isPaused = !isPaused;
            return isPaused;
        },

        resetView: function() {
            isPaused = false;
            activeWindowMs = ROFL.Config.TIME_WINDOW_MINUTES * 60000;
            const now = new Date();
            Plotly.relayout(plotDiv, {
                'xaxis.range': [new Date(now - activeWindowMs), now],
                'yaxis.range': [49.0, 51.0], 'yaxis.autorange': false
            });
            return false;
        },

        toggleTooltips: function(enabled) {
            isTooltipEnabled = enabled;
            if (!enabled) tooltipEl.style.display = 'none';
            Plotly.relayout(plotDiv, { 
                showspikes: enabled,
                hovermode: enabled ? 'x' : false
            });
        },

        _appendAnn: function(ann) {
            const current = plotDiv.layout.annotations || [];
            Plotly.relayout(plotDiv, { 'annotations': current.concat([ann]) });
        }
    };
})();