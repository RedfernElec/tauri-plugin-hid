'use strict';

var core = require('@tauri-apps/api/core');

/**
 * Enumerates all available HID devices connected to the system.
 *
 * @returns Promise resolving to an array of HidDevice objects
 * @example
 * ```typescript
 * const devices = await enumerate();
 * console.log(`Found ${devices.length} HID devices`);
 * devices.forEach(device => {
 *   console.log(`${device.manufacturerString} ${device.productString}`);
 * });
 * ```
 */
async function enumerate() {
    const infoList = await core.invoke('plugin:hid|enumerate', {});
    const devices = [];
    for (const info of infoList) {
        const device = new HidDevice();
        Object.assign(device, info);
        devices.push(device);
    }
    return devices;
}
/**
 * Class representing a HID device with methods for communication.
 */
class HidDevice {
    constructor() {
        /** Unique path identifier for the device */
        /** @remarks The path is used to match devices between frontend and backend */
        this.path = '';
        /** USB vendor ID (e.g., 0x046D for Logitech) */
        this.vendorId = 0;
        /** USB product ID specific to the device model */
        this.productId = 0;
        /** Device serial number if available */
        /** @remarks The serial number may not be available when enumerating on Android as permissions are required for access */
        this.serialNumber = '';
        /** Device release/version number */
        this.releaseNumber = 0;
        /** Manufacturer name if available */
        this.manufacturerString = '';
        /** Product name if available */
        this.productString = '';
        /** Whether the device is currently open */
        this.isOpen = false;
    }
    /**
     * Opens a connection to the HID device.
     * Must be called before read/write operations.
     *
     * @throws Will throw an error if the device cannot be opened
     * @example
     * ```typescript
     * // Find a specific device by vendor ID and product ID
     * const devices = await enumerate();
     * const myDevice = devices.find(d => d.vendorId === 0x1234 && d.productId === 0x5678);
     *
     * if (myDevice) {
     *   try {
     *     await myDevice.open();
     *     console.log("Device opened successfully");
     *
     *     // Perform operations with the device
     *     const data = new Uint8Array([0x01, 0x02, 0x03]);
     *     await myDevice.write(data.buffer);
     *
     *     // Always close the device when done
     *     await myDevice.close();
     *     console.log("Device closed");
     *   } catch (error) {
     *     console.error("Error:", error);
     *   }
     * } else {
     *   console.error("Device not found");
     * }
     * ```
     */
    async open() {
        await core.invoke('plugin:hid|open', {
            path: this.path,
        });
        this.isOpen = true;
    }
    /**
     * Closes the connection to the HID device.
     * Should be called when finished with the device.
     */
    async close() {
        this.isOpen = false;
        await core.invoke('plugin:hid|close', {
            path: this.path,
        });
    }
    /**
     * Reads data from the HID device.
     *
     * @param timeout - Read timeout in milliseconds (-1 = no timeout i.e. wait indefinitely).
     * @returns Promise resolving to an ArrayBuffer containing the read data. If the timeout is reached, the promise will resolve with an empty buffer.
     * @throws Will throw an error if reading fails but not if the timeout is reached.
     * @example
     * ```typescript
     * const data = await device.read(100); // 100 milliseconds timeout
     * const view = new Uint8Array(data);
     * console.log("Received data:", Array.from(view));
     * ```
     */
    async read(timeout = 0, size = 64) {
        let result = await core.invoke('plugin:hid|read', {
            path: this.path,
            timeout: timeout,
            size: size
        });
        return result;
    }
    /**
     * Writes data to the HID device.
     *
     * @param data - ArrayBuffer containing the data to write
     * @throws Will throw an error if writing fails
     * @example
     * ```typescript
     * // Create a buffer with report ID 0x01 followed by some data
     * const data = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
     * await device.write(data.buffer);
     * console.log("Data written successfully");
     * ```
     *
     * @remarks
     * For devices with a single report (no report ID), the first byte should be zero.
     * For example: `new Uint8Array([0x00, 0x01, 0x02, 0x03])`
     * The implementation will automatically strip this leading zero for compatibility with the HID API.
     */
    async write(data) {
        await core.invoke('plugin:hid|write', {
            path: this.path,
            data,
        });
    }
}

exports.HidDevice = HidDevice;
exports.enumerate = enumerate;
