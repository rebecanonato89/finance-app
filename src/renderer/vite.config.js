const { defineConfig } = require("vite");
const react = require("@vitejs/plugin-react");
const path = require("path");

module.exports = defineConfig({
	plugins: [react()],
	root: __dirname,
	base: "./",
	server: {
		port: 5173,
		strictPort: true
	},
	build: {
		outDir: path.resolve(__dirname, "..", "..", "dist", "renderer"),
		emptyOutDir: true
	}
});
