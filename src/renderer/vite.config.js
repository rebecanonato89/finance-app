const { defineConfig } = require("vite");
const react = require("@vitejs/plugin-react");
const path = require("path");
const pkg = require(path.resolve(__dirname, "..", "..", "package.json"));

module.exports = defineConfig({
	plugins: [react()],
	root: __dirname,
	base: "./",
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version)
	},
	server: {
		port: 5173,
		strictPort: true
	},
	build: {
		outDir: path.resolve(__dirname, "..", "..", "dist", "renderer"),
		emptyOutDir: true
	}
});
