import { Config } from "@remotion/cli/config";

// JPEG frames render faster; quality is set per-render via CLI (--crf / hardware accel).
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
