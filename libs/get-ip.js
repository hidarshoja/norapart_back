const os = require('os');
const crypto = require('crypto');
const getLocalIPAddress = () => {
    const networkInterfaces = os.networkInterfaces();
    for (const interfaceName in networkInterfaces) {
        for (const iface of networkInterfaces[interfaceName]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address; // Return the local IP address
            }
        }
    }
    return 'Unable to determine local IP';
};

function getMacAddress() {
    const networkInterfaces = os.networkInterfaces();
  
    for (const interfaceName in networkInterfaces) {
      const interfaces = networkInterfaces[interfaceName];
  
      for (const iface of interfaces) {
        // Ensure the interface is not internal (e.g., loopback)
        if (!iface.internal && iface.mac) {
          return iface.mac;
        }
      }
    }
  
    return "MAC Address not found";
  }


function generateHardwareHash() {
    const data = [
        os.cpus()[0].model, // CPU model
        os.totalmem(),      // Total memory
        os.platform(),      // Platform (e.g., Linux, Windows)
        os.arch(),          // Architecture (e.g., x64)
    ].join("-");

    // Create a SHA256 hash
    const hash = crypto.createHash("sha256").update(data).digest("base64");
    console.log("Hardware Hash:", hash);
    return hash;
}

module.exports = { getLocalIPAddress, getMacAddress, generateHardwareHash };
