import express from 'express';
import cors from 'cors';
import { getLogs, getSetting, setSetting } from './db.js';
import { syncBiometricData } from './zktecoService.js';
import './cron.js'; // Initialize the cron jobs

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// API: Get Attendance Logs
app.get('/api/attendance', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const logs = await getLogs(limit);
        res.json({ success: true, data: logs });
    } catch (err) {
        console.error("Error fetching logs:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// API: Get Biometric Device Settings
app.get('/api/settings/biometric', async (req, res) => {
    try {
        const ip = await getSetting('DEVICE_IP');
        const port = await getSetting('DEVICE_PORT');
        res.json({ success: true, data: { ip: ip || '', port: port || '4370' } });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// API: Save Biometric Device Settings
app.post('/api/settings/biometric', async (req, res) => {
    const { ip, port } = req.body;
    try {
        await setSetting('DEVICE_IP', ip);
        await setSetting('DEVICE_PORT', port);
        // Also trigger an immediate sync to test connection
        const syncResult = await syncBiometricData(ip, parseInt(port) || 4370);
        res.json({ success: true, message: 'Settings saved', syncResult });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// API: Trigger Manual Sync
app.post('/api/attendance/sync', async (req, res) => {
    try {
        const ip = await getSetting('DEVICE_IP');
        const port = await getSetting('DEVICE_PORT') || 4370;

        if (!ip) {
            return res.status(400).json({ success: false, error: 'Device IP not configured' });
        }

        const syncResult = await syncBiometricData(ip, parseInt(port));
        res.json(syncResult);
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

app.listen(PORT, () => {
    console.log(`Backend server listening on port ${PORT}`);
});
