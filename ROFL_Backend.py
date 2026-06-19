# -*- coding: utf-8 -*-
import threading
import serial
import serial.tools.list_ports
import MySQLdb
import time
import json
import smtplib
import requests  # <--- ADD THIS LINE HERE
import random
from urlparse import urlparse, parse_qs
from email.MIMEMultipart import MIMEMultipart
from email.MIMEText import MIMEText
from datetime import datetime
from SimpleWebSocketServer import SimpleWebSocketServer, WebSocket
from BaseHTTPServer import BaseHTTPRequestHandler, HTTPServer

# ==========================================
#          1. CONFIGURATION
# ==========================================
DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'passwd': 'plnterbaik',
    'db': 'databasefreq'
}

WS_PORT = 8765
HTTP_PORT = 8000

# --- NOTIFICATION CONFIGURATION ---
NOTIFY_CONFIG = {
    'ENABLED': True,
    'SMTP_SERVER': 'smtp.gmail.com',
    'SMTP_PORT': 587,
    'SENDER_EMAIL': 'opsis.tambora@gmail.com',
    'SENDER_PASS': 'fxwg noej foue jkbq', 
    'RECIPIENTS': ['fernandabondan07@gmail.com', 'kasturi0691@gmail.com', 'opsis2.up2bntb@gmail.com', 'opsis.tambora@gmail.com'],
}

# --- WHATSAPP (WAHA) CONFIGURATION ---
WAHA_CONFIG = {
    'ENABLED': True,
    'API_URL': 'http://localhost:3000/api/sendText',
    'API_KEY': '97e8c5ac2bab4c4f841e20745d1a4200',
    'SESSION_NAME': 'default',
    # Format: CountryCode + Number + @c.us (No '+' sign)
    # Example: '6281234567890@c.us', '120363196155066317@g.us', '6282132249070@c.us'
    'RECIPIENTS': ['120363196155066317@g.us'] # Replace with your target numbers
}

# --- PROTECTION THRESHOLDS ---
UFR_THRESHOLDS = [
    {'level': 'Islanding', 'val': 48.00},
    {'level': 'UFR 6', 'val': 48.20},
    {'level': 'UFR 5', 'val': 48.40},
    {'level': 'UFR 4', 'val': 48.60},
    {'level': 'UFR 3', 'val': 48.80},
    {'level': 'UFR 2', 'val': 49.00},
    {'level': 'UFR 1', 'val': 49.20}
]

# --- NON-UFR EVENTS ---
NON_UFR_THRESHOLDS = [
   # {'level': 'Over Frekuensi', 'val': 50.30},
    {'level': 'PEMBANGKIT TRIP or OTHERS non UFR', 'val': 49.55}
]

RECOVERY_HYSTERESIS = 0.4

# --- GLOBAL VARIABLES ---
ws_clients = []

# ==========================================
#      2. NOTIFICATION SERVICE
# ==========================================
class NotificationService:
    def send_event_report(self, event_data):
        level_name = event_data['level']
        
        # 1. Dispatch Email Alert
        if NOTIFY_CONFIG['ENABLED']:
            print ">>> [EMAIL] Dispatching Summary for " + level_name + "..."
            subject = "ROFL EVENT REPORT: " + level_name
            email_body = (
                "⚠️ ROFL TRANSIENT EVENT REPORT ⚠️\n"
                "----------------------------------------\n"
                "Event Type:      " + level_name + "\n"
                "Threshold:       " + str(event_data['threshold']) + " Hz\n"
                "\n"
                "Event Start:     " + str(event_data['start_time']) + "\n"
                "Lowest Freq:     " + str(event_data['min_val']) + " Hz (NADIR)\n"
                "Nadir Time:      " + str(event_data['min_time']) + "\n"
                "Recovery Time:   " + str(event_data['end_time']) + "\n"
                "----------------------------------------\n"
                "Status: Event Cleared (Frequency Recovered).\n\n"
                "Broadcast Email Alert System by UP2B NTB - OPSIS 2\n"
                "STRATEGI OPERASI SISTEM 2 - FERNANDA BONDAN S"
            )
            t_email = threading.Thread(target=self._send_email_thread, args=(subject, email_body))
            t_email.start()

        # 2. Dispatch WhatsApp Alert
        if WAHA_CONFIG['ENABLED']:
            print ">>> [WAHA] Dispatching WhatsApp Summary for " + level_name + "..."
            wa_body = (
                "*⚠️ ROFL TRANSIENT EVENT REPORT ⚠️*\n"
                "----------------------------------------\n"
                "*Event Type:* " + level_name + "\n"
                "*Threshold:* " + str(event_data['threshold']) + " Hz\n"
                "*Lowest Freq (NADIR):* " + str(event_data['min_val']) + " Hz\n"
                "*Recovery Time:* " + str(event_data['end_time']) + "\n"
                "----------------------------------------\n"
                "Status: Event Cleared.\n\n\n"
                "WhatsApp Alert System by UP2B NTB - OPSIS 2\n"
                "*_This is an auto generated message._*"
            )
            t_waha = threading.Thread(target=self._send_waha_thread, args=(wa_body,))
            t_waha.start()

    def _send_email_thread(self, subject, body):
        try:
            msg = MIMEMultipart()
            msg['From'] = NOTIFY_CONFIG['SENDER_EMAIL']
            msg['To'] = ", ".join(NOTIFY_CONFIG['RECIPIENTS'])
            msg['Subject'] = subject
            msg.attach(MIMEText(body, 'plain'))

            server = smtplib.SMTP(NOTIFY_CONFIG['SMTP_SERVER'], NOTIFY_CONFIG['SMTP_PORT'])
            server.starttls()
            server.login(NOTIFY_CONFIG['SENDER_EMAIL'], NOTIFY_CONFIG['SENDER_PASS'])
            server.sendmail(NOTIFY_CONFIG['SENDER_EMAIL'], NOTIFY_CONFIG['RECIPIENTS'], msg.as_string())
            server.quit()
            print "   >>> [SUCCESS] Email Sent."
        except Exception as e:
            print "   >>> [ERROR] Email Failed:", e

    def _send_waha_thread(self, text_body):
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Api-Key": WAHA_CONFIG['API_KEY']
        }

        for number in WAHA_CONFIG['RECIPIENTS']:
            payload = {
                "session": WAHA_CONFIG['SESSION_NAME'],
                "chatId": number,
                "text": text_body
            }

            try:
                response = requests.post(WAHA_CONFIG['API_URL'], headers=headers, data=json.dumps(payload))
                
                if response.status_code in [200, 201]:
                    print "   >>> [SUCCESS] WAHA Sent to " + number
                else:
                    print "   >>> [ERROR] WAHA Failed for " + number + ". Resp: " + response.text

                # --- ADDED: 2-3 second delay to prevent WhatsApp from blocking the session ---
                sleep_time = random.uniform(1.8, 3.2)
                print "   >>> [INFO] Anti-spam pause for " + str(round(sleep_time, 2)) + " seconds..."
                time.sleep(sleep_time)

            except Exception as e:
                print "   >>> [EXCEPTION] WAHA Request Failed:", e

# ==========================================
#      3. PROTECTION MONITOR (Lifecycle Tracking)
# ==========================================
class ProtectionMonitor:
    def __init__(self, notifier):
        self.notifier = notifier
        self.all_rules = UFR_THRESHOLDS + NON_UFR_THRESHOLDS
        
        # State Dictionary
        # Structure: { 'UFR 1': None, 'UFR 2': { 'start_time': ..., 'min_val': 48.9, ... } }
        self.active_events = {t['level']: None for t in self.all_rules}

    def process(self, freq, timestamp):
        try:
            freq = float(freq)
        except: return

        for rule in self.all_rules:
            lvl_name = rule['level']
            thresh = rule['val']
            current_event = self.active_events[lvl_name]

            # --- CASE A: EVENT ACTIVE (TRACKING) ---
            if current_event is not None:
                # 1. Update Nadir (Minimum Value)
                if freq < current_event['min_val']:
                    current_event['min_val'] = freq
                    current_event['min_time'] = timestamp
                
                # 2. Check Recovery (End Event)
                if freq > (thresh + RECOVERY_HYSTERESIS):
                    # Finalize Event
                    current_event['end_time'] = timestamp
                    
                    # Dispatch Notification
                    self.notifier.send_event_report(current_event)
                    
                    # Clear State
                    self.active_events[lvl_name] = None
                    print "   [INFO] " + lvl_name + " Event Closed. Nadir: " + str(current_event['min_val'])

            # --- CASE B: EVENT INACTIVE (WAITING) ---
            else:
                # 1. Trigger Start
                if freq <= thresh:
                    print "   [WARN] " + lvl_name + " Started at " + str(freq)
                    # Initialize Event Object
                    self.active_events[lvl_name] = {
                        'level': lvl_name,
                        'threshold': thresh,
                        'start_time': timestamp,
                        'min_val': freq,        # Initial min is start value
                        'min_time': timestamp,
                        'end_time': None
                    }

# ==========================================
#      4. HTTP SERVER (History + Test)
# ==========================================
class HistoryHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        # A. HISTORY
        if self.path == '/history':
            try:
                self.send_response(200)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()

                conn = MySQLdb.connect(**DB_CONFIG)
                cursor = conn.cursor()
                query = "SELECT Time, Value FROM freqlogger ORDER BY Time DESC LIMIT 30000"
                cursor.execute(query)
                rows = cursor.fetchall()
                
                history_data = []
                for row in reversed(rows):
                    history_data.append({"timestamp": str(row[0]), "value": float(row[1])})

                self.wfile.write(json.dumps(history_data))
                conn.close()
            except Exception as e:
                print "API Error:", e
        
        # B. TEST INJECTION (Updated for Lifecycle testing)
        elif self.path.startswith('/test'):
            try:
                query = urlparse(self.path).query
                params = parse_qs(query)
                val_str = params.get('val', [None])[0]
                
                if val_str:
                    test_val = float(val_str)
                    now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')
                    
                    print ">>> [TEST] Injecting:", test_val
                    protection.process(test_val, now_str)
                    broadcast_live(now_str, test_val)
                    
                    self.send_response(200)
                    self.wfile.write("Injected: " + str(test_val))
                else:
                    self.send_response(400)
                    self.wfile.write("Missing val")
            except Exception as e:
                self.send_response(500)
                self.wfile.write("Error: " + str(e))
                
        else:
            self.send_response(404)

    def log_message(self, format, *args): return

def run_http_server():
    httpd = HTTPServer(('0.0.0.0', HTTP_PORT), HistoryHandler)
    print "### History API running on Port " + str(HTTP_PORT) + " ###"
    httpd.serve_forever()

# ==========================================
#      5. WEBSOCKET SERVER
# ==========================================
class LiveFreqHandler(WebSocket):
    def handleConnected(self):
        ws_clients.append(self)
    def handleClose(self):
        ws_clients.remove(self)

def run_websocket_server():
    server = SimpleWebSocketServer('0.0.0.0', WS_PORT, LiveFreqHandler)
    print "### WebSocket Server Listening on Port", WS_PORT, "###"
    server.serveforever()

def broadcast_live(timestamp, value):
    if not ws_clients: return
    try:
        payload = json.dumps({"timestamp": timestamp, "value": float(value)})
        for client in ws_clients:
            client.sendMessage(unicode(payload))
    except: pass

# ==========================================
#      6. MAIN LOGIC
# ==========================================
db = None
notifier = NotificationService()
protection = ProtectionMonitor(notifier)

def main():
    print "### ROFL Unified v4 (Transient Analysis Enabled) ###"

    t1 = threading.Thread(target=run_websocket_server)
    t1.daemon = True
    t1.start()

    t2 = threading.Thread(target=run_http_server)
    t2.daemon = True
    t2.start()

    global db
    try:
        db_conn = MySQLdb.connect(**DB_CONFIG)
        db_cursor = db_conn.cursor()
    except:
        print "DB Error - Continuing without DB"

    arduino_ports = [p.device for p in serial.tools.list_ports.comports() if 'Arduino' in p.description or 'CH340' in p.description]
    
    # SIMULATION
    if not arduino_ports:
        print "No Arduino - Simulation Mode..."
        import random
        while True:
            # Simulate a 50Hz signal
            fake_val = str(round(random.uniform(49.95, 50.05), 3)) 
            now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')
            
            broadcast_live(now_str, fake_val)
            if 'db_cursor' in locals():
                try:
                    db_cursor.execute('INSERT INTO freqlogger (Time,Value) VALUES (%s,%s)', (now_str, fake_val))
                    db_conn.commit()
                except: pass
            
            protection.process(fake_val, now_str)
            time.sleep(0.05)

    # REAL MODE
    print "Connecting to Arduino on", arduino_ports[0]
    try:
        device = serial.Serial(arduino_ports[0], 19200)
    except: return

    print "Starting Capture..."
    while True:
        try:
            line = device.readline()
            if not line: continue
            clean_val = line.strip()
            now_str = datetime.now().strftime('%Y-%m-%d %H:%M:%S.%f')
            
            broadcast_live(now_str, clean_val)
            
            if 'db_cursor' in locals():
                try:
                    db_cursor.execute('INSERT INTO freqlogger (Time,Value) VALUES (%s,%s)', (now_str, clean_val))
                    db_conn.commit()
                except: pass
            
            protection.process(clean_val, now_str)
            print "##### Programmable Frequency Logger (ROFL) with Transient Analysis #####"
            print "Developed by PLN UP2B Minahasa - Muh Irfan, Unggul W, Arif M"
            print "Modified  by PLN UP2B NTB OPSIS2 - Fer. Bondan"
            print "GI Sumbawa - Received Freq :", clean_val
        except:
            time.sleep(1)

if __name__ == "__main__":
    main()