const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

const currentBlockList = config.resolver.blockList;
const blockListPatterns = Array.isArray(currentBlockList)
  ? currentBlockList
  : currentBlockList
    ? [currentBlockList]
    : [];

config.resolver.blockList = [
  ...blockListPatterns,
  /.*\.test\.[jt]sx?$/,
  /.*\.spec\.[jt]sx?$/,
];

module.exports = config;
