import ZKLib from 'zklib-js';
import { insertLogs } from './db.js';

/**
 * Connects to the ZKTeco device and syncs attendance logs to the SQLite DB
 * @param {string} ip The IP address of the ZKTeco device
 * @param {number} port The port of the ZKTeco device (usually 4370)
 */
export const syncBiometricData = async (ip, port = 4370) => {
    let zkInstance = null;
    try {
        console.log(`Attempting to connect to ZKTeco device at ${ip}:${port}...`);
        zkInstance = new ZKLib(ip, port, 10000, 4000);

        try {
            // Attempt to create a socket connection first
            await zkInstance.createSocket();
        } catch (e) {
            console.warn("TCP connection failed, falling back to UDP...", e);
            // Some specific models may require this or fail and throw, but we will catch it
        }

        // Get general info about the device
        const info = await zkInstance.getInfo();
        console.log('Connected to device!', info);

        // Fetch all attendance logs from the device
        console.log('Fetching attendance logs...');
        const logs = await zkInstance.getAttendances();

        if (logs && logs.data && logs.data.length > 0) {
            console.log(`Fetched ${logs.data.length} total logs from device.`);
            // Store logs in DB (Duplicate logic handled by DB constraints)
            const result = await insertLogs(logs.data);
            console.log(result.message);
        } else {
            console.log('No new attendance logs found on the device.');
        }

        return { success: true, message: `Sync successful. Device connected.` };
    } catch (err) {
        console.error('Error syncing biometric data:', err);
        return { success: false, error: err.message };
    } finally {
        if (zkInstance) {
            try {
                // Free resources block device and disconnect
                await zkInstance.disconnect();
            } catch (e) {
                console.error('Error disconnecting:', e.message);
            }
        }
    }
};
