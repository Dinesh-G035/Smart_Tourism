# AI/ML Crowd Prediction & Recommendation Architecture
## Review 1 & Review 4 Future Integration Specification

### 1. Overview
The **AI-Based Smart Tourism Management System** incorporates an intelligent microservice layer for crowd forecasting, safety risk prediction, and adaptive destination recommendations. In **Review 0**, the architecture and schema hooks are established; full model training and inference pipelines will be integrated in subsequent reviews.

---

### 2. High-Level Integration Architecture

```
+-------------------------------------------------------------+
|                      MERN Client (React)                   |
|   - Real-time Crowd Indicator (Review 1)                   |
|   - Smart Route & Less-Crowded Recommender (Review 4)       |
+------------------------------+------------------------------+
                               |
                               v (REST / WebSocket)
+-------------------------------------------------------------+
|                     Node.js / Express API                   |
|   - Authentication & Role Guards                            |
|   - API Gateway & Ingestion Pipelines                       |
|   - Aggregates IoT counts & schedules sync                  |
+------------------------------+------------------------------+
                               |
                               v (HTTP / gRPC)
+-------------------------------------------------------------+
|               Python AI/ML Service (FastAPI / Flask)        |
|   - Model Inference Engine (scikit-learn, XGBoost, LSTM)    |
|   - Feature Engineering Pipeline                            |
|   - Crowd Density Level Classifier (Low/Moderate/High/Surge)|
+------------------------------+------------------------------+
                               |
                               v
+-------------------------------------------------------------+
|                     MongoDB Database                         |
|   - Destinations, Users, CrowdHistory, Predictions, Alerts   |
+-------------------------------------------------------------+
```

---

### 3. Planned AI/ML Datasets & Feature Vectors

The crowd prediction model will evaluate:
1. **Temporal Features**: Day of week, month, hour of day, public holidays, Tamil festival calendar (e.g. Pongal, Chithirai, Karthigai Deepam).
2. **Weather Features**: Temperature (°C), precipitation (mm), cloud cover, humidity.
3. **Sensor Counts**: Real-time hourly visitor entry/exit counts from IoT gates.
4. **Historical Density**: Moving averages over past 7, 30, and 365 days.

---

### 4. Future MongoDB Schemas for Review 1 & 4

```javascript
// CrowdData Collection (Review 1)
const CrowdDataSchema = new mongoose.Schema({
  destinationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
  timestamp: { type: Date, default: Date.now },
  currentCount: { type: Number, required: true },
  capacityLimit: { type: Number, default: 5000 },
  densityLevel: { 
    type: String, 
    enum: ['Low', 'Moderate', 'High', 'Surge Alert'], 
    default: 'Moderate' 
  },
  sensorSource: { type: String, default: 'ESP32_GATE_01' }
});

// CrowdPrediction Collection (Review 1)
const PredictionSchema = new mongoose.Schema({
  destinationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
  forecastTimestamp: { type: Date, required: true },
  predictedCount: { type: Number, required: true },
  confidenceScore: { type: Number, min: 0, max: 1 },
  recommendedVisitTime: { type: String }
});
```

---

### 5. Review Roadmap
- **Review 0**: Foundation, MERN Core, Destination CRUD, User Authentication, Favorites, Architecture Design (Current Phase - 30%).
- **Review 1**: Python FastAPI crowd prediction service with scikit-learn time-series forecasting.
- **Review 2**: ESP32 + IR bidirectional visitor counting sensor integration.
- **Review 3**: Tourist safety monitoring, SOS trigger, and emergency geofence alerts.
- **Review 4**: AI recommendation engine for alternative, less-crowded destinations.
- **Review 5**: Real-time weather, traffic, and festival intelligence integration.
- **Review 6**: Comprehensive tourist booking, service provider portals, and end-to-end evaluation.
