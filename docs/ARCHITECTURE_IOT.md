# IoT Visitor Counting & Crowd Ingestion Architecture
## Review 2 Future Hardware Integration Specification

### 1. Overview
The IoT hardware subsystem leverages **ESP32 microcontroller units** paired with **bidirectional Infrared (IR) obstacle/beam-break sensors** installed at destination ingress and egress choke points to count visitors in real-time.

---

### 2. Hardware Architecture & Signal Flow

```
+-------------------------------------------------------------+
|              Physical Tourism Destination Gateway           |
|                                                             |
|   [ IR Sensor A ] ───> Entry Beam Choke                     |
|   [ IR Sensor B ] ───> Exit Beam Choke                      |
+------------------------------+------------------------------+
                               |
                               v (GPIO Digital Interrupts)
+-------------------------------------------------------------+
|                 ESP32 Microcontroller Unit                  |
|   - Directional Logic: Beam A -> Beam B = Inward Count (+1) |
|   - Directional Logic: Beam B -> Beam A = Outward Count (-1)|
|   - Local Buffer & Debouncing Filter                        |
|   - Wi-Fi / MQTT / HTTPS Client                             |
+------------------------------+------------------------------+
                               |
                               v (JSON POST / MQTT Publish)
+-------------------------------------------------------------+
|               Node.js IoT Gateway Ingestion API              |
|   POST /api/iot/visitor-count                               |
|   Payload: { gatewayId, destinationId, entryCount, exitCount }
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
|              MongoDB Real-Time Sensor Telemetry              |
|   - Updates live destination occupancy                      |
|   - Feeds time-series dataset into Python ML Model          |
+-------------------------------------------------------------+
```

---

### 3. Future Sensor Payload Specification (Review 2)

```json
{
  "sensorId": "ESP32_MDU_MEENAKSHI_EAST_01",
  "destinationCode": "MDU_MEENAKSHI_TEMPLE",
  "timestamp": "2026-09-21T14:30:00.000Z",
  "metrics": {
    "entries": 42,
    "exits": 28,
    "netOccupancyDelta": 14,
    "batteryVoltage": 3.92,
    "rssi": -65
  }
}
```

---

### 4. Safety & Surge Alerts Trigger (Review 3)
When net occupancy crosses 85% of rated safety capacity:
1. IoT gateway flags `SURGE_WARNING` in Express server.
2. Web dashboard updates status pill to `High Crowd / Warning`.
3. AI recommendation model activates automatic rerouting to alternate attractions.
