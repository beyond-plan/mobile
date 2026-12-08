const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// admin/ is a separate web app: the mobile bundler must never read it or its node_modules.
const adminDir = path.join(__dirname, 'admin').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
config.resolver.blockList = [config.resolver.blockList, new RegExp(`^${adminDir}[\\\\/].*`)].flat().filter(Boolean);

module.exports = withNativeWind(config, { input: './global.css' });
